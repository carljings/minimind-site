# MiniMind 项目指南

## 项目范围

- `model/`: 原生 PyTorch Decoder-only MiniMind（Dense / MoE）、LoRA 与随仓库提供的 tokenizer。
- `trainer/`: tokenizer、预训练、SFT、LoRA、蒸馏、DPO、PPO、GRPO/CISPO、Agentic RL；公共路径和检查点逻辑在 `trainer_utils.py`。
- `dataset/`: JSONL 数据集加载与各训练阶段的数据格式。
- `eval_llm.py`: 从仓库根目录进行交互式推理。
- `scripts/`: OpenAI 兼容服务、WebUI、模型转换和 Tool Call 评测。

## 运行约定

- 从仓库根目录运行 `eval_llm.py`；所有 `trainer/train_*.py` 的默认相对路径假定当前目录为 `trainer/`。
- 训练权重默认写入 `out/`，可恢复检查点写入 `checkpoints/`；二者均为本地产物，不应提交。权重名包含隐藏维度，MoE 版本额外带 `_moe` 后缀。
- 当前主线的最小训练路线是 `pretrain_t2t_mini.jsonl` → `train_pretrain.py` → `sft_t2t_mini.jsonl` → `train_full_sft.py`。数据放在 `dataset/`，原生权重放在 `out/`。
- Transformers 格式权重可作为 `--load_from` 路径直接推理；原生 PyTorch 路径使用仓库 `model/` tokenizer 和 `out/<weight>_<hidden_size>.pth`。

## 环境与验证

- README 的参考环境是 Python 3.10.16、CUDA 12.2、NVIDIA 3090 24 GB；本仓库未锁定 Python、PyTorch 或 CUDA 版本，先在项目专用虚拟环境中确认组合。
- `requirements.txt` 中 PyTorch 被注释掉；按所选 CPU/CUDA/MPS 平台单独安装兼容的 PyTorch。`serve_openai_api.py` 还直接依赖 `fastapi` 和 `uvicorn`，使用服务前确认它们已安装。
- 不下载大数据集/模型、不安装大型依赖、不启动训练，除非任务明确授权。可先运行无副作用检查：`python -B -m compileall -q model dataset trainer scripts eval_llm.py`（仅在依赖已安装的环境中）。
- 未发现自动化测试；改动后至少运行相关脚本的 `--help`、静态编译检查，并在有小型本地样本或已下载权重时做定向 smoke test。

## 修改边界

- 保留工作树中已有的未跟踪文件和用户改动；只暂存本任务涉及的路径。
- 训练脚本通过 `torchrun` 使用 DDP/NCCL；不要假设 CPU 或 macOS MPS 能覆盖 CUDA 多卡/RL 路径。
- 变更模型结构、tokenizer 或 chat template 时，明确权重与数据集兼容性影响；不要在未迁移权重的情况下静默替换 tokenizer。


<claude-mem-context>
# Memory Context

# claude-mem status

This project has no memory yet. The current session will seed it; subsequent sessions will receive auto-injected context for relevant past work.

Memory injection starts on your second session in a project.

`/learn-codebase` is available if the user wants to front-load the entire repo into memory in a single pass (~5 minutes on a typical repo, optional). Otherwise memory builds passively as work happens.

Live activity: http://localhost:37701
How it works: `/how-it-works`

This message disappears once the first observation lands.
</claude-mem-context>