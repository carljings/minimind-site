#!/usr/bin/env python3
"""
MiniMind-3 四阶段真实训练脚本（适配 Google Colab L4 / A100 / G4 / T4）

阶段清单：
  1. Pretrain (从零随机初始化)  — pretrain_t2t_mini.jsonl 真实语料
  2. Full SFT (基于官方 pretrain_768.pth) — sft_t2t_mini.jsonl 真实多轮对话
  3. DPO (基于官方 full_sft_768.pth) — dpo.jsonl 真实偏好对 (chosen/rejected)
  4. RLVR / Agentic RL (基于官方 full_sft_768.pth) — agent_rl_math.jsonl 确定性数学工具校验
     同时在相同 rollout batch 上记录 GRPO token-level ratio 与 Qwen GSPO sequence-level ratio 分布。

输出：
  /content/minimind_v6_out/training-run.json  （结构化实测曲线 + 硬件信息 + 训练前后生成对比）
  /content/minimind_v6_out/*.pth              （各阶段 FP16 权重）
"""
import argparse
import gc
import json
import math
import os
import random
import subprocess
import sys
import time
import urllib.request
from contextlib import nullcontext
from datetime import datetime, timezone
from pathlib import Path

WORK_DIR = Path(os.environ.get("MINIMIND_WORK", "/content/minimind_v6"))
REPO_DIR = WORK_DIR / "minimind"
DATA_DIR = WORK_DIR / "dataset"
CKPT_DIR = WORK_DIR / "weights"
OUT_DIR = Path(os.environ.get("MINIMIND_OUT", "/content/minimind_v6_out"))

HF_DS = "https://huggingface.co/datasets/jingyaogong/minimind_dataset/resolve/main"
HF_WT = "https://huggingface.co/jingyaogong/minimind-3-pytorch/resolve/main"


def log(msg: str) -> None:
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def run_cmd(cmd: list[str], cwd: Path | None = None) -> str:
    res = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed ({' '.join(cmd)}):\n{res.stderr[-1500:]}")
    return res.stdout.strip()


def stream_head_jsonl(url: str, dest: Path, max_lines: int, max_bytes: int = 80 * 1024 * 1024) -> int:
    """按需流式拉取大型 JSONL 前 N 条完整样本，避免在 Colab 浪费带宽下载 1.7GB 全量。"""
    if dest.exists() and dest.stat().st_size > 1024:
        with dest.open("r", encoding="utf-8") as f:
            n = sum(1 for _ in f)
        if n >= min(max_lines, 500):
            log(f"复用已有数据 {dest.name} ({n} 行, {dest.stat().st_size/1e6:.1f} MB)")
            return n
    log(f"流式下载 {dest.name} (目标 {max_lines} 条)...")
    req = urllib.request.Request(url, headers={"User-Agent": "minimind-v6-colab/1.0"})
    count = 0
    total_bytes = 0
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".part")
    with urllib.request.urlopen(req, timeout=60) as resp, tmp.open("wb") as out:
        for raw_line in resp:
            total_bytes += len(raw_line)
            if total_bytes > max_bytes and count >= 200:
                break
            line = raw_line.strip()
            if not line:
                continue
            try:
                json.loads(line.decode("utf-8"))
            except Exception:
                continue
            out.write(line + b"\n")
            count += 1
            if count >= max_lines:
                break
    tmp.replace(dest)
    log(f"完成 {dest.name}: {count} 条 ({dest.stat().st_size/1e6:.2f} MB)")
    return count


def download_file(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 1024 * 100:
        log(f"复用已有文件 {dest.name} ({dest.stat().st_size/1e6:.1f} MB)")
        return
    log(f"下载 {dest.name}...")
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".part")
    req = urllib.request.Request(url, headers={"User-Agent": "minimind-v6-colab/1.0"})
    with urllib.request.urlopen(req, timeout=180) as resp, tmp.open("wb") as out:
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            out.write(chunk)
    tmp.replace(dest)
    log(f"完成 {dest.name}: {dest.stat().st_size/1e6:.2f} MB")


def ensure_repo() -> str:
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if not (REPO_DIR / "model" / "model_minimind.py").exists():
        log("克隆 jingyaogong/minimind (shallow)...")
        run_cmd(["git", "clone", "--depth", "1", "https://github.com/jingyaogong/minimind.git", str(REPO_DIR)])
    commit = run_cmd(["git", "rev-parse", "--short", "HEAD"], cwd=REPO_DIR)
    log(f"MiniMind 仓库就绪 @ {commit}")
    if str(REPO_DIR) not in sys.path:
        sys.path.insert(0, str(REPO_DIR))
    return commit


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="MiniMind-3 4-Stage Real Colab Trainer")
    p.add_argument("--pretrain-steps", type=int, default=260)
    p.add_argument("--sft-steps", type=int, default=180)
    p.add_argument("--dpo-steps", type=int, default=140)
    p.add_argument("--rl-steps", type=int, default=32)
    p.add_argument("--rl-num-gen", type=int, default=6)
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--save-weights", action="store_true", default=True)
    p.add_argument("--drive-backup", type=str, default="", help="可选：Google Drive 备份目录，例如 /content/drive/MyDrive/MiniMind_V6")
    return p.parse_args()


def main() -> None:
    args = parse_args()
    started_at = datetime.now(timezone.utc)
    t_all = time.time()

    # 检查依赖（Colab 默认自带 torch / transformers；按需补齐 datasets）
    try:
        import datasets  # noqa: F401
    except ImportError:
        log("安装 datasets...")
        run_cmd([sys.executable, "-m", "pip", "install", "-q", "datasets"])

    import torch
    import torch.nn.functional as F
    from torch.utils.data import DataLoader
    from transformers import AutoTokenizer

    repo_commit = ensure_repo()
    from model.model_minimind import MiniMindConfig, MiniMindForCausalLM
    from dataset.lm_dataset import PretrainDataset, SFTDataset, DPODataset, AgentRLDataset
    from trainer.trainer_utils import get_lr, resolve_dtype, setup_seed
    from trainer.train_dpo import logits_to_log_probs
    from trainer.train_agent import rollout_batch, calculate_rewards, parse_tool_calls, validate_gt_in_text
    from trainer.rollout_engine import create_rollout_engine, compute_per_token_logps

    setup_seed(args.seed)
    device = "cuda:0" if torch.cuda.is_available() else "cpu"
    if device == "cpu":
        raise RuntimeError("未检测到 CUDA GPU，请先在 Colab 选择 GPU 运行时（建议 L4 或 A100）。")

    gpu_name = torch.cuda.get_device_name(0)
    vram_total_gb = round(torch.cuda.get_device_properties(0).total_memory / (1024 ** 3), 2)
    dtype_str = resolve_dtype("bfloat16", device)
    amp_dtype = torch.bfloat16 if dtype_str == "bfloat16" else torch.float16
    autocast_ctx = torch.amp.autocast("cuda", dtype=amp_dtype)
    log(f"硬件核验: {gpu_name} | 显存 {vram_total_gb} GiB | PyTorch {torch.__version__} | CUDA {torch.version.cuda} | dtype={dtype_str}")

    tokenizer = AutoTokenizer.from_pretrained(str(REPO_DIR / "model"))
    if tokenizer.pad_token_id is None:
        tokenizer.pad_token_id = 0

    def reset_peak():
        torch.cuda.synchronize()
        torch.cuda.reset_peak_memory_stats()

    def peak_mb() -> float:
        torch.cuda.synchronize()
        return round(torch.cuda.max_memory_allocated() / (1024 ** 2), 1)

    @torch.no_grad()
    def sample_raw(model, prompt: str, max_new: int = 80) -> str:
        model.eval()
        ids = tokenizer(f"{tokenizer.bos_token}{prompt}", return_tensors="pt", add_special_tokens=False).input_ids.to(device)
        out = model.generate(inputs=ids, max_new_tokens=max_new, do_sample=False, eos_token_id=tokenizer.eos_token_id, repetition_penalty=1.15)
        txt = tokenizer.decode(out[0, ids.size(1):].tolist(), skip_special_tokens=True).strip()
        model.train()
        return txt[:280]

    @torch.no_grad()
    def sample_chat(model, user_msg: str, max_new: int = 160, open_thinking: bool = False, tools=None) -> str:
        model.eval()
        msgs = [{"role": "user", "content": user_msg}]
        ctx = tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True, tools=tools, open_thinking=open_thinking)
        ids = tokenizer(ctx, return_tensors="pt", add_special_tokens=False).input_ids.to(device)
        out = model.generate(inputs=ids, max_new_tokens=max_new, do_sample=False, eos_token_id=tokenizer.eos_token_id, repetition_penalty=1.12)
        txt = tokenizer.decode(out[0, ids.size(1):].tolist(), skip_special_tokens=True).strip()
        model.train()
        return txt[:460]

    def load_pth(model, pth: Path) -> None:
        sd = torch.load(pth, map_location="cpu", weights_only=True)
        missing, unexpected = model.load_state_dict(sd, strict=False)
        if missing or unexpected:
            log(f"  [load_pth {pth.name}] missing={len(missing)} {missing[:4]} unexpected={len(unexpected)} {unexpected[:4]}")
        else:
            log(f"  [load_pth {pth.name}] 权重 100% 精确匹配")

    def save_pth(model, name: str) -> str:
        if not args.save_weights:
            return ""
        p = OUT_DIR / name
        torch.save({k: v.half().cpu() for k, v in model.state_dict().items()}, p)
        return f"{name} ({p.stat().st_size/1e6:.1f} MB)"

    # 拉取所需数据与官方基线权重
    pt_path = DATA_DIR / "pretrain_t2t_mini_head.jsonl"
    sft_path = DATA_DIR / "sft_t2t_mini_head.jsonl"
    dpo_path = DATA_DIR / "dpo.jsonl"
    math_path = DATA_DIR / "agent_rl_math.jsonl"
    pretrain_wt = CKPT_DIR / "pretrain_768.pth"
    sft_wt = CKPT_DIR / "full_sft_768.pth"

    pt_n = stream_head_jsonl(f"{HF_DS}/pretrain_t2t_mini.jsonl", pt_path, max_lines=6000, max_bytes=45 * 1024 * 1024)
    sft_n = stream_head_jsonl(f"{HF_DS}/sft_t2t_mini.jsonl", sft_path, max_lines=5000, max_bytes=45 * 1024 * 1024)
    download_file(f"{HF_DS}/dpo.jsonl", dpo_path)
    download_file(f"{HF_DS}/agent_rl_math.jsonl", math_path)
    download_file(f"{HF_WT}/pretrain_768.pth", pretrain_wt)
    download_file(f"{HF_WT}/full_sft_768.pth", sft_wt)

    cfg = MiniMindConfig(hidden_size=768, num_hidden_layers=8, use_moe=False)
    tmp_m = MiniMindForCausalLM(cfg)
    params_m = round(sum(p.numel() for p in tmp_m.parameters()) / 1e6, 2)
    del tmp_m

    report: dict = {
        "status": "completed",
        "version": "v6",
        "repo": "jingyaogong/minimind",
        "repo_commit": repo_commit,
        "started_at": started_at.isoformat(),
        "hardware": {
            "gpu": gpu_name,
            "vram_total_gb": vram_total_gb,
            "torch": torch.__version__,
            "cuda": str(torch.version.cuda),
            "dtype": dtype_str,
        },
        "model": {
            "name": "MiniMind-3 Dense (64M)",
            "params_m": params_m,
            "hidden_size": cfg.hidden_size,
            "num_hidden_layers": cfg.num_hidden_layers,
            "num_attention_heads": cfg.num_attention_heads,
            "num_key_value_heads": cfg.num_key_value_heads,
            "intermediate_size": cfg.intermediate_size,
            "vocab_size": cfg.vocab_size,
        },
        "billing": {
            "cu_before": None,
            "cu_after": None,
            "cu_delta": None,
            "note": "由 Colab 面板/CLI 在会话前后核对回填",
        },
        "stages": {},
    }

    def flush_report() -> None:
        (OUT_DIR / "training-run.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    # =========================================================================
    # Stage 1: Pretrain (From Scratch — 随机初始化 64M)
    # =========================================================================
    log("=== Stage 1/4: Pretrain (从零随机初始化) ===")
    setup_seed(args.seed)
    pt_ds = PretrainDataset(str(pt_path), tokenizer, max_length=512)
    pt_bs = 16 if vram_total_gb >= 20 else 8
    pt_accum = 2 if pt_bs == 16 else 4
    pt_loader = DataLoader(pt_ds, batch_size=pt_bs, shuffle=True, num_workers=2, pin_memory=True, drop_last=True)
    model = MiniMindForCausalLM(cfg).to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=6e-4, weight_decay=0.05)
    scaler = torch.amp.GradScaler("cuda", enabled=(dtype_str == "float16"))

    pt_prompts = ["人工智能的本质是", "秋天早晨的公园里，"]
    pt_samples = [{"step": 0, "outputs": {p: sample_raw(model, p, 48) for p in pt_prompts}}]
    pt_curve = []
    pt_tokens = 0
    reset_peak()
    t0 = time.time()
    it = iter(pt_loader)
    for step in range(1, args.pretrain_steps + 1):
        lr = get_lr(step, args.pretrain_steps, 6e-4, warmup_ratio=0.10)
        for pg in opt.param_groups:
            pg["lr"] = lr
        opt.zero_grad(set_to_none=True)
        step_loss = 0.0
        for _ in range(pt_accum):
            try:
                x, y = next(it)
            except StopIteration:
                it = iter(pt_loader)
                x, y = next(it)
            x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
            pt_tokens += int((y != -100).sum().item())
            with autocast_ctx:
                out = model(x, labels=y)
                loss = out.loss / pt_accum
            scaler.scale(loss).backward()
            step_loss += out.loss.item() / pt_accum
        scaler.unscale_(opt)
        gnorm = float(torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0).item())
        scaler.step(opt)
        scaler.update()

        if step == 1 or step % 10 == 0 or step == args.pretrain_steps:
            elapsed = time.time() - t0
            pt_curve.append({
                "step": step,
                "loss": round(step_loss, 4),
                "ppl": round(math.exp(min(step_loss, 12.0)), 2),
                "lr": round(lr, 7),
                "grad_norm": round(gnorm, 3),
                "tok_per_s": round(pt_tokens / max(elapsed, 0.1), 1),
            })
            if step in (1, 50, 100, 150, 200, args.pretrain_steps):
                log(f"  [Pretrain] step {step}/{args.pretrain_steps} | loss={step_loss:.4f} | ppl={math.exp(min(step_loss, 12)):.1f} | lr={lr:.2e} | {pt_tokens/max(elapsed,0.1):.0f} tok/s")
        if step in (args.pretrain_steps // 2, args.pretrain_steps):
            pt_samples.append({"step": step, "outputs": {p: sample_raw(model, p, 48) for p in pt_prompts}})

    pt_sec = round(time.time() - t0, 1)
    pt_saved = save_pth(model, "v6_pretrain_scratch_768.pth")
    report["stages"]["pretrain"] = {
        "title": "Pretrain 从零预训练",
        "init": "随机初始化 (theoretical ln(6400) ≈ 8.764)",
        "dataset": f"pretrain_t2t_mini.jsonl (前 {pt_n} 条)",
        "steps": args.pretrain_steps,
        "effective_batch": pt_bs * pt_accum,
        "max_seq_len": 512,
        "lr_peak": 6e-4,
        "warmup_ratio": 0.10,
        "tokens_seen": pt_tokens,
        "elapsed_s": pt_sec,
        "peak_vram_mb": peak_mb(),
        "loss_start": pt_curve[0]["loss"],
        "loss_end": pt_curve[-1]["loss"],
        "avg_tok_per_s": round(pt_tokens / max(pt_sec, 0.1), 1),
        "checkpoint": pt_saved,
        "curve": pt_curve,
        "samples": pt_samples,
    }
    flush_report()
    del model, opt, scaler, pt_loader, pt_ds
    gc.collect()
    torch.cuda.empty_cache()

    # =========================================================================
    # Stage 2: Full SFT (基于官方 pretrain_768.pth)
    # =========================================================================
    log("=== Stage 2/4: Full SFT (基于官方 pretrain_768.pth) ===")
    setup_seed(args.seed + 1)
    sft_ds = SFTDataset(str(sft_path), tokenizer, max_length=512)
    sft_bs = 12 if vram_total_gb >= 20 else 6
    sft_accum = 2 if sft_bs == 12 else 4
    sft_loader = DataLoader(sft_ds, batch_size=sft_bs, shuffle=True, num_workers=2, pin_memory=True, drop_last=True)
    model = MiniMindForCausalLM(cfg).to(device)
    load_pth(model, pretrain_wt)
    opt = torch.optim.AdamW(model.parameters(), lr=2.5e-5, weight_decay=0.01)
    scaler = torch.amp.GradScaler("cuda", enabled=(dtype_str == "float16"))

    sft_prompts = ["用一句话解释什么是梯度下降。", "请列出学习 Python 的 3 个实用建议。"]
    sft_before = {p: sample_chat(model, p, 120) for p in sft_prompts}
    sft_curve = []
    sft_tokens = 0
    sft_active_tokens = 0
    reset_peak()
    t0 = time.time()
    it = iter(sft_loader)
    for step in range(1, args.sft_steps + 1):
        lr = get_lr(step, args.sft_steps, 2.5e-5, warmup_ratio=0.10)
        for pg in opt.param_groups:
            pg["lr"] = lr
        opt.zero_grad(set_to_none=True)
        step_loss = 0.0
        step_active = 0
        step_total = 0
        did_backward = False
        for _ in range(sft_accum):
            try:
                x, y = next(it)
            except StopIteration:
                it = iter(sft_loader)
                x, y = next(it)
            x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
            active = int((y[:, 1:] != -100).sum().item())
            non_pad = int((x != tokenizer.pad_token_id).sum().item())
            step_active += active
            step_total += max(non_pad, 1)
            sft_active_tokens += active
            sft_tokens += non_pad
            if active == 0:
                continue
            with autocast_ctx:
                out = model(x, labels=y)
                loss = out.loss / sft_accum
            scaler.scale(loss).backward()
            did_backward = True
            step_loss += out.loss.item() / sft_accum
        if not did_backward:
            continue
        scaler.unscale_(opt)
        gnorm = float(torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0).item())
        scaler.step(opt)
        scaler.update()

        if step == 1 or step % 10 == 0 or step == args.sft_steps:
            elapsed = time.time() - t0
            sft_curve.append({
                "step": step,
                "loss": round(step_loss, 4),
                "lr": round(lr, 8),
                "grad_norm": round(gnorm, 3),
                "assistant_ratio": round(step_active / max(step_total, 1), 3),
                "tok_per_s": round(sft_tokens / max(elapsed, 0.1), 1),
            })
            if step in (1, 40, 80, 120, args.sft_steps):
                log(f"  [SFT] step {step}/{args.sft_steps} | loss={step_loss:.4f} | mask_ratio={step_active/max(step_total,1):.2f} | lr={lr:.2e}")

    sft_after = {p: sample_chat(model, p, 120) for p in sft_prompts}
    sft_sec = round(time.time() - t0, 1)
    sft_saved = save_pth(model, "v6_sft_768.pth")
    report["stages"]["sft"] = {
        "title": "Full SFT 监督微调",
        "init": "官方 pretrain_768.pth (137.7 MB)",
        "dataset": f"sft_t2t_mini.jsonl (前 {sft_n} 条)",
        "steps": args.sft_steps,
        "effective_batch": sft_bs * sft_accum,
        "max_seq_len": 512,
        "lr_peak": 2.5e-5,
        "warmup_ratio": 0.10,
        "tokens_seen": sft_tokens,
        "assistant_tokens": sft_active_tokens,
        "elapsed_s": sft_sec,
        "peak_vram_mb": peak_mb(),
        "loss_start": sft_curve[0]["loss"],
        "loss_end": sft_curve[-1]["loss"],
        "checkpoint": sft_saved,
        "curve": sft_curve,
        "comparisons": [{"prompt": p, "before": sft_before[p], "after": sft_after[p]} for p in sft_prompts],
    }
    flush_report()
    del model, opt, scaler, sft_loader, sft_ds
    gc.collect()
    torch.cuda.empty_cache()

    # =========================================================================
    # Stage 3: DPO (基于官方 full_sft_768.pth — 双模型无 RM RLHF)
    # =========================================================================
    log("=== Stage 3/4: DPO 直接偏好优化 (基于官方 full_sft_768.pth) ===")
    setup_seed(args.seed + 2)
    dpo_ds = DPODataset(str(dpo_path), tokenizer, max_length=512)
    dpo_bs = 4
    dpo_accum = 2
    dpo_beta = 0.15
    dpo_lr = 4e-7
    dpo_loader = DataLoader(dpo_ds, batch_size=dpo_bs, shuffle=True, num_workers=2, pin_memory=True, drop_last=True)

    model = MiniMindForCausalLM(cfg).to(device)
    load_pth(model, sft_wt)
    ref_model = MiniMindForCausalLM(cfg).to(device)
    load_pth(ref_model, sft_wt)
    ref_model.eval().requires_grad_(False)
    opt = torch.optim.AdamW(model.parameters(), lr=dpo_lr)
    scaler = torch.amp.GradScaler("cuda", enabled=(dtype_str == "float16"))

    dpo_prompts = ["我最近总是熬夜刷手机，怎么调整作息？", "请简明对比一下 SFT 和 RLHF 的区别。"]
    dpo_before = {p: sample_chat(model, p, 140) for p in dpo_prompts}
    dpo_curve = []
    win_hist = []
    reset_peak()
    t0 = time.time()
    it = iter(dpo_loader)
    for step in range(1, args.dpo_steps + 1):
        lr = get_lr(step, args.dpo_steps, dpo_lr, warmup_ratio=0.10)
        for pg in opt.param_groups:
            pg["lr"] = lr
        opt.zero_grad(set_to_none=True)
        acc_loss = acc_margin = acc_rw = acc_rl = acc_hit = 0.0
        for _ in range(dpo_accum):
            try:
                batch = next(it)
            except StopIteration:
                it = iter(dpo_loader)
                batch = next(it)
            x = torch.cat([batch["x_chosen"], batch["x_rejected"]], dim=0).to(device, non_blocking=True)
            y = torch.cat([batch["y_chosen"], batch["y_rejected"]], dim=0).to(device, non_blocking=True)
            m = torch.cat([batch["mask_chosen"], batch["mask_rejected"]], dim=0).to(device, non_blocking=True)
            with autocast_ctx:
                with torch.no_grad():
                    ref_lp = (logits_to_log_probs(ref_model(x).logits, y) * m).sum(dim=1)
                pol_lp = (logits_to_log_probs(model(x).logits, y) * m).sum(dim=1)
                half = pol_lp.size(0) // 2
                c_pol, r_pol = pol_lp[:half], pol_lp[half:]
                c_ref, r_ref = ref_lp[:half], ref_lp[half:]
                rw = dpo_beta * (c_pol - c_ref)
                rl = dpo_beta * (r_pol - r_ref)
                margin = rw - rl
                loss_val = -F.logsigmoid(margin).mean()
                loss = loss_val / dpo_accum
            scaler.scale(loss).backward()
            acc_loss += loss_val.item() / dpo_accum
            acc_margin += margin.mean().item() / dpo_accum
            acc_rw += rw.mean().item() / dpo_accum
            acc_rl += rl.mean().item() / dpo_accum
            acc_hit += (margin > 0).float().mean().item() / dpo_accum
        scaler.unscale_(opt)
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        scaler.step(opt)
        scaler.update()
        win_hist.append(acc_hit)

        if step == 1 or step % 7 == 0 or step == args.dpo_steps:
            smooth_acc = sum(win_hist[-14:]) / len(win_hist[-14:])
            dpo_curve.append({
                "step": step,
                "loss": round(acc_loss, 4),
                "margin": round(acc_margin, 4),
                "chosen_reward": round(acc_rw, 4),
                "rejected_reward": round(acc_rl, 4),
                "chosen_acc": round(smooth_acc, 3),
                "lr": round(lr, 9),
            })
            if step in (1, 35, 70, 105, args.dpo_steps):
                log(f"  [DPO] step {step}/{args.dpo_steps} | loss={acc_loss:.4f} | margin={acc_margin:+.4f} | acc={smooth_acc:.2%}")

    dpo_after = {p: sample_chat(model, p, 140) for p in dpo_prompts}
    dpo_sec = round(time.time() - t0, 1)
    dpo_saved = save_pth(model, "v6_dpo_768.pth")
    report["stages"]["dpo"] = {
        "title": "DPO 直接偏好优化",
        "init": "官方 full_sft_768.pth (Policy + 冻结 Reference 双模型)",
        "dataset": f"dpo.jsonl ({len(dpo_ds)} 对偏好样本)",
        "steps": args.dpo_steps,
        "effective_batch": dpo_bs * dpo_accum,
        "max_seq_len": 512,
        "beta": dpo_beta,
        "lr_peak": dpo_lr,
        "elapsed_s": dpo_sec,
        "peak_vram_mb": peak_mb(),
        "loss_start": dpo_curve[0]["loss"],
        "loss_end": dpo_curve[-1]["loss"],
        "margin_end": dpo_curve[-1]["margin"],
        "chosen_acc_end": dpo_curve[-1]["chosen_acc"],
        "checkpoint": dpo_saved,
        "curve": dpo_curve,
        "comparisons": [{"prompt": p, "before": dpo_before[p], "after": dpo_after[p]} for p in dpo_prompts],
    }
    flush_report()
    del model, ref_model, opt, scaler, dpo_loader, dpo_ds
    gc.collect()
    torch.cuda.empty_cache()

    # =========================================================================
    # Stage 4: RLVR / Agentic RL (CISPO + 同步记录 Token Ratio vs GSPO Seq Ratio)
    # =========================================================================
    log("=== Stage 4/4: RLVR / Agentic RL (CISPO + GSPO ratio 实测对比) ===")
    setup_seed(args.seed + 3)
    rl_ds = AgentRLDataset(str(math_path), tokenizer, max_length=768)
    # 选取包含工具定义与数值 GT 的样本，确保纯规则可验证奖励信号干净
    rl_indices = [i for i in range(len(rl_ds)) if rl_ds.samples[i].get("gt")][: max(args.rl_steps * 4, 200)]
    random.Random(args.seed).shuffle(rl_indices)

    model = MiniMindForCausalLM(cfg).to(device)
    load_pth(model, sft_wt)
    ref_model = MiniMindForCausalLM(cfg).to(device)
    load_pth(ref_model, sft_wt)
    ref_model.eval().requires_grad_(False)

    rl_lr = 4e-7
    rl_beta = 0.08
    eps_high = 5.0
    num_gen = args.rl_num_gen
    opt = torch.optim.AdamW(model.parameters(), lr=rl_lr)
    rollout_engine = create_rollout_engine(
        engine_type="torch",
        policy_model=model,
        tokenizer=tokenizer,
        device=device,
        autocast_ctx=autocast_ctx,
    )
    rollout_engine.update_policy(model)

    # 固定 2 道未参与首步的数学工具题做训练前后对比
    eval_items = [rl_ds[rl_indices[-1]], rl_ds[rl_indices[-2]]]
    train_pool = rl_indices[:-2]

    def run_eval_agent(items):
        out_list = []
        for item in items:
            msgs = [dict(m) for m in item["messages"]]
            user_q = next((m["content"] for m in reversed(msgs) if m["role"] == "user"), "")
            comps, _, _, _, _, _, turns, unfin = rollout_batch(
                rollout_engine, tokenizer, [msgs], [item["tools"]], num_gen=1,
                max_turns=3, max_new_tokens=180, thinking_ratio=0.7, device=device
            )
            prompt_str = tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True, tools=item["tools"])
            rw = calculate_rewards([prompt_str], comps, [item["gt"]], [item["tools"]], 1, None, device, turns, unfin)[0].item()
            calls = []
            for t_txt in turns[0]:
                calls.extend(parse_tool_calls(t_txt))
            out_list.append({
                "question": user_q[:180],
                "gt": item["gt"],
                "turns": [t[:300] for t in turns[0]],
                "tool_calls": len(calls),
                "reward": round(rw, 3),
                "passed": bool(validate_gt_in_text(comps[0], item["gt"])),
            })
        return out_list

    rl_before = run_eval_agent(eval_items)
    rl_curve = []
    total_rollouts = 0
    best_trajectory = None
    reset_peak()
    t0 = time.time()

    for step in range(1, args.rl_steps + 1):
        b_idx = [train_pool[(step * 2 + k) % len(train_pool)] for k in range(2)]
        items = [rl_ds[i] for i in b_idx]
        msgs_b = [[dict(m) for m in it["messages"]] for it in items]
        tools_b = [it["tools"] for it in items]
        gt_b = [it["gt"] for it in items]

        with torch.no_grad():
            completions, _, p_ids_b, r_ids_b, r_masks_b, r_old_lp_b, turn_outs_b, unfin_b = rollout_batch(
                rollout_engine, tokenizer, msgs_b, tools_b, num_gen=num_gen,
                max_turns=3, max_new_tokens=160, thinking_ratio=0.75, device=device
            )
        total_rollouts += len(completions)
        prompts = [tokenizer.apply_chat_template(m, tokenize=False, add_generation_prompt=True, tools=t) for m, t in zip(msgs_b, tools_b)]
        rewards = calculate_rewards(prompts, completions, gt_b, tools_b, num_gen, None, device, turn_outs_b, unfin_b)

        # 统计工具调用率 & GT 命中率
        hits = 0
        tool_used = 0
        for idx, comp in enumerate(completions):
            gt = gt_b[idx // num_gen]
            if gt and validate_gt_in_text(comp, gt):
                hits += 1
            if any(parse_tool_calls(t) for t in turn_outs_b[idx]):
                tool_used += 1
            if best_trajectory is None or rewards[idx].item() > best_trajectory["reward"]:
                q = next((m["content"] for m in reversed(msgs_b[idx // num_gen]) if m["role"] == "user"), "")
                best_trajectory = {
                    "step": step,
                    "question": q[:180],
                    "gt": gt,
                    "reward": round(rewards[idx].item(), 3),
                    "turns": [t[:360] for t in turn_outs_b[idx]],
                }

        packed = []
        max_total = 768
        for p, r, m, olp in zip(p_ids_b, r_ids_b, r_masks_b, r_old_lp_b):
            ids = p + r
            mask = [0] * len(p) + m
            old_lp = [0.0] * max(len(p) - 1, 0) + olp
            if len(ids) > max_total:
                ids = ids[-max_total:]
                mask = mask[-max_total:]
                old_lp = old_lp[-(len(ids) - 1):]
            packed.append((ids, mask, old_lp))

        seq_lens = torch.tensor([len(x[0]) for x in packed], device=device)
        max_len = int(seq_lens.max().item())
        input_ids = torch.tensor([x[0] + [tokenizer.pad_token_id] * (max_len - len(x[0])) for x in packed], device=device)
        full_rmask = torch.tensor([x[1] + [0] * (max_len - len(x[1])) for x in packed], device=device, dtype=torch.float32)
        old_per_tok = torch.tensor([x[2] + [0.0] * ((max_len - 1) - len(x[2])) for x in packed], device=device, dtype=torch.float32)
        attn_mask = (torch.arange(max_len, device=device).unsqueeze(0) < seq_lens.unsqueeze(1)).long()
        cmask = full_rmask[:, 1:]
        tok_counts = cmask.sum(dim=1)
        valid_rows = tok_counts > 0

        if not valid_rows.any():
            continue

        grouped = rewards.view(-1, num_gen)
        mean_r = grouped.mean(dim=1).repeat_interleave(num_gen)
        std_r = grouped.std(dim=1, unbiased=False).repeat_interleave(num_gen)
        adv = (rewards - mean_r) / (std_r + 1e-4)

        opt.zero_grad(set_to_none=True)
        with autocast_ctx:
            logits = model(input_ids, attention_mask=attn_mask).logits[:, :-1, :]
            per_tok_lp = F.log_softmax(logits, dim=-1).gather(2, input_ids[:, 1:].unsqueeze(-1)).squeeze(-1)
        with torch.no_grad():
            ref_per_tok = compute_per_token_logps(ref_model, input_ids, max_len - 1, attention_mask=attn_mask)

        log_ratio = (per_tok_lp - old_per_tok).float()
        tok_ratio = torch.exp(log_ratio.clamp(-10, 10))
        # Qwen GSPO 序列级几何平均重要性比率: exp(mean_t(log_ratio))
        seq_log_ratio = (log_ratio * cmask).sum(dim=1) / tok_counts.clamp(min=1)
        gspo_seq_ratio = torch.exp(seq_log_ratio.clamp(-5, 5))

        kl_diff = (ref_per_tok - per_tok_lp).float()
        per_tok_kl = torch.exp(kl_diff.clamp(-10, 10)) - kl_diff - 1.0
        # MiniMind-3 默认 CISPO：只截断并 detach 重要性权重，保留 log_prob 梯度
        clamped_w = torch.clamp(tok_ratio, max=eps_high).detach()
        per_tok_loss = -(clamped_w * adv.unsqueeze(1) * per_tok_lp.float() - rl_beta * per_tok_kl)
        policy_loss = ((per_tok_loss * cmask).sum(dim=1)[valid_rows] / tok_counts[valid_rows]).mean()
        policy_loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        opt.step()

        # 每 4 步同步一次 rollout policy，让 off-policy ratio 差异真实显现便于对比 token vs GSPO
        if step % 4 == 0 or step == args.rl_steps:
            rollout_engine.update_policy(model)

        valid_tok_ratios = tok_ratio[cmask.bool()].detach()
        tok_dev = float((valid_tok_ratios - 1.0).abs().max().item()) if valid_tok_ratios.numel() else 0.0
        gspo_dev = float((gspo_seq_ratio[valid_rows] - 1.0).abs().max().item())
        avg_kl = float(((per_tok_kl * cmask).sum() / cmask.sum().clamp(min=1)).item())

        rl_curve.append({
            "step": step,
            "reward": round(float(rewards.mean().item()), 4),
            "gt_pass_rate": round(hits / len(completions), 3),
            "tool_rate": round(tool_used / len(completions), 3),
            "kl_ref": round(avg_kl, 5),
            "adv_std": round(float(adv.std().item()), 3),
            "policy_loss": round(float(policy_loss.item()), 4),
            "avg_len": round(float(tok_counts.mean().item()), 1),
            "tok_ratio_max_dev": round(tok_dev, 5),
            "gspo_ratio_max_dev": round(gspo_dev, 5),
        })
        if step == 1 or step % 4 == 0 or step == args.rl_steps:
            log(f"  [RLVR/CISPO] step {step}/{args.rl_steps} | reward={rewards.mean():.3f} | gt={hits}/{len(completions)} | tool={tool_used}/{len(completions)} | kl={avg_kl:.4f} | |r_tok-1|_max={tok_dev:.4f} vs |s_gspo-1|_max={gspo_dev:.5f}")

    rl_after = run_eval_agent(eval_items)
    rl_sec = round(time.time() - t0, 1)
    rl_saved = save_pth(model, "v6_agent_cispo_768.pth")
    report["stages"]["rlvr"] = {
        "title": "RLVR / Agentic RL (CISPO)",
        "init": "官方 full_sft_768.pth (Policy + 冻结 Reference，确定性规则校验零 RM)",
        "dataset": f"agent_rl_math.jsonl ({len(rl_ds)} 题多轮数学工具)",
        "algorithm": "CISPO (sync every 4 steps; simultaneously logs GSPO sequence ratio)",
        "steps": args.rl_steps,
        "prompts_per_step": 2,
        "num_generations": num_gen,
        "total_rollouts": total_rollouts,
        "beta_kl": rl_beta,
        "epsilon_high": eps_high,
        "lr": rl_lr,
        "elapsed_s": rl_sec,
        "peak_vram_mb": peak_mb(),
        "reward_start": rl_curve[0]["reward"] if rl_curve else 0.0,
        "reward_end": rl_curve[-1]["reward"] if rl_curve else 0.0,
        "reward_mean_first_quarter": round(sum(x["reward"] for x in rl_curve[: max(1, len(rl_curve)//4)]) / max(1, len(rl_curve)//4), 4),
        "reward_mean_last_quarter": round(sum(x["reward"] for x in rl_curve[-max(1, len(rl_curve)//4):]) / max(1, len(rl_curve)//4), 4),
        "checkpoint": rl_saved,
        "curve": rl_curve,
        "best_trajectory": best_trajectory,
        "eval_before": rl_before,
        "eval_after": rl_after,
    }

    finished_at = datetime.now(timezone.utc)
    report["finished_at"] = finished_at.isoformat()
    report["total_elapsed_s"] = round(time.time() - t_all, 1)

    out_json = OUT_DIR / "training-run.json"
    out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    log(f"全部 4 阶段完成！总耗时 {report['total_elapsed_s']}s ({report['total_elapsed_s']/60:.1f} min)")
    log(f"结果已写入: {out_json} ({out_json.stat().st_size/1024:.1f} KB)")

    if args.drive_backup:
        dst = Path(args.drive_backup)
        dst.mkdir(parents=True, exist_ok=True)
        import shutil
        shutil.copy2(out_json, dst / "training-run.json")
        for pth in OUT_DIR.glob("*.pth"):
            shutil.copy2(pth, dst / pth.name)
        log(f"已备份至 Google Drive: {dst}")


if __name__ == "__main__":
    main()
