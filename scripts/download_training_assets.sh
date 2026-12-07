#!/usr/bin/env bash

# 下载 MiniMind 全部公开 JSONL 数据和默认 InternLM2-1.8B-Reward。
# 本脚本只影响自己的进程：显式清除代理环境变量，并让 curl 对所有地址直连。

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DATASET_DIR="$PROJECT_ROOT/dataset"
REWARD_DIR="$(dirname "$PROJECT_ROOT")/internlm2-1_8b-reward"

# 直连 ModelScope 单连接过慢，因此使用 Hugging Face 国内镜像做 Range 下载。
# 最终文件仍使用官方仓库公布的大小和 SHA-256 校验，镜像内容不可信时不会落盘。
DATASET_BASE_URL="https://hf-mirror.com/datasets/jingyaogong/minimind_dataset/resolve/main"
REWARD_BASE_URL="https://hf-mirror.com/internlm/internlm2-1_8b-reward/resolve/main"

# 每个文件切成 32 MiB 分块，同时最多下载 16 块。
CHUNK_SIZE=$((32 * 1024 * 1024))
PARALLEL_DOWNLOADS=16

# 清除当前进程继承的所有常见代理变量；不会修改系统或 shell 配置文件。
unset HTTP_PROXY HTTPS_PROXY ALL_PROXY http_proxy https_proxy all_proxy
export NO_PROXY='*'
export no_proxy='*'

# 格式：相对路径|期望字节数|SHA-256。lora_identity 不是 LFS 文件，官方 API 未提供 SHA。
DATASET_ENTRIES=(
  "agent_rl.jsonl|82036930|cb96bcc8096aecc5eccaab858f75d5ace1dc22da2302c2230457e29744a761ab"
  "agent_rl_math.jsonl|18372683|5f2f6f8e90d8d5c698561b7540ec8b4bc8cb0a568e329cd4e7fc4d378ccd60cb"
  "dpo.jsonl|53653322|ee934a8a455ccc99d1334d63e1254dd1d64f497fd067cfcbb71e3043f5b46768"
  "lora_exam.jsonl|24650716|0e8debd0b1b822a91201a5e8f5a6f6faa45161a39612bf975572053eee26eeef"
  "lora_identity.jsonl|22789|26d4eafb384d2e024580ea19d1d517a57ebab60eef5c642ea695c5d77fbb806e"
  "lora_medical.jsonl|34002385|abf66d2bf14bf5704f6c9f1a166061f55d95e4dfd03c29a3c33d085ccaca593f"
  "pretrain_t2t.jsonl|8275074893|31efc9a6fa7430769c0e78cde1c8ec0273ac7bbad20614c0ee58bccef327cc9d"
  "pretrain_t2t_mini.jsonl|1241043656|6dd6716c84ab36897bdbfc7f88e04f4441c48c1ab7ecee88ce0b0e7d4685560c"
  "rlaif.jsonl|23754740|8c6634db971fa34b0217f7db4f7c30684f57d20bbb771eb717f1b5aeacb089ba"
  "sft_t2t_mini.jsonl|1739201170|abb1e76b2056e14728beb78db96b7b3c491a0bef1ed3e34a9b381b28f29fa518"
  "sft_t2t.jsonl|14096018369|b5dab3d590b3b4ae3bfeec891ba0c76b0de5acbec4f4b078dcd3912eb1735c79"
)

# 奖励模型完整文件清单，包含权重、Tokenizer、自定义代码、说明和评测结果。
REWARD_ENTRIES=(
  ".gitattributes|1519|11ad7efa24975ee4b0c3c3a38ed18737f0658a5f75a0a96787b576a78a023361"
  "README.md|16491|0196c2491ed9b8e27cdef90c2c48abfcbbc5641415f71cb54b16956e6d16fee4"
  "config.json|813|a50c39e11d22fb4250c2fa82724dbd59c8b2b1885fa85ca4565b4f710dc0c957"
  "configuration_internlm2.py|9042|8b645f86e6a6bf9895eff775718fc85454da6c15c275bc28bf8fc54d1fc7f74c"
  "model-00001-of-00002.safetensors|1981392544|b0cbcdad5899d93dd653a4bf7fdf65e1d9668aaf61c0d5d41be1529e96b902ea"
  "model-00002-of-00002.safetensors|1417790344|6421a9ec59b5e7b127c1b99fb80b88e5e013a9f2769a2f3000b8c99c99ad4630"
  "model.safetensors.index.json|13682|d59589bef9aed26422d6475c4bba85aa8703197c50dbc0abf814a53434df3ffd"
  "modeling_internlm2.py|91364|32114decf3b8e21af96ed5327f77d8cdefb2a96d26af4a1ed63af45f14572656"
  "reward_bench_results/eval-set/internlm2-1_8b-reward.json|996|dda38f448666f6a36e87118cfd98c46a97f823d75cf09f76a9f2fd4de1cceedf"
  "reward_bench_results/pref-sets/internlm2-1_8b-reward.json|400|8bf844f060e25cd422672c0bc4b431f2d63a6644ec2b16bba8b74ee6e4a4ad22"
  "special_tokens_map.json|809|54252d86e6290c9ee9eca79f767668edb03b72cb745ba9aa49902d6ea780d11c"
  "tokenization_internlm2.py|8806|444d4c2b0da158e61c34b3c727943f0ad454770c74b307f4d881f03603335eef"
  "tokenization_internlm2_fast.py|7805|1fe5f033032afc400b9b8b0274f16efd57c6ebaab46a2f6fe9f961afb868ae10"
  "tokenizer.model|1477754|f868398fc4e05ee1e8aeba95ddf18ddcc45b8bce55d5093bead5bbf80429b48b"
  "tokenizer_config.json|2950|49e72c79132f88a490e8c66f4d493ed954520ea2be46cd71e2c94c458ce00784"
)

file_size() {
  wc -c < "$1" | tr -d '[:space:]'
}

file_sha256() {
  shasum -a 256 "$1" | awk '{print $1}'
}

verify_file() {
  local target="$1"
  local expected_size="$2"
  local expected_sha="$3"

  [[ -f "$target" ]] || return 1
  [[ "$(file_size "$target")" == "$expected_size" ]] || return 1

  if [[ "$expected_sha" != "-" ]]; then
    [[ "$(file_sha256 "$target")" == "$expected_sha" ]] || return 1
  fi
}

download_one() {
  local base_url="$1"
  local relative_path="$2"
  local destination_root="$3"
  local expected_size="$4"
  local expected_sha="$5"
  local target="$destination_root/$relative_path"
  local partial="$target.part"
  local assembled="$target.assembled"
  local chunk_dir="$partial.chunks"
  local url="$base_url/$relative_path"
  local existing_size
  local next_start
  local chunk_end
  local chunk_path
  local chunk_count=0
  local pid
  local -a pids=()
  local -a chunk_paths=()

  mkdir -p "$(dirname "$target")"

  if verify_file "$target" "$expected_size" "$expected_sha"; then
    printf 'VERIFIED %s\n' "$target"
    return
  fi

  if [[ -e "$target" ]]; then
    printf 'ERROR existing target failed validation: %s\n' "$target" >&2
    return 1
  fi

  touch "$partial"
  existing_size="$(file_size "$partial")"

  if (( existing_size > expected_size )); then
    printf 'ERROR partial file is larger than expected: %s\n' "$partial" >&2
    return 1
  fi

  mkdir -p "$chunk_dir"
  printf 'DOWNLOADING %s (%s/%s bytes already present)\n' "$relative_path" "$existing_size" "$expected_size"

  next_start="$existing_size"
  while (( next_start < expected_size )); do
    chunk_end=$((next_start + CHUNK_SIZE - 1))
    if (( chunk_end >= expected_size )); then
      chunk_end=$((expected_size - 1))
    fi

    chunk_path="$chunk_dir/chunk_$(printf '%020d' "$next_start")"
    chunk_paths+=("$chunk_path")

    download_chunk "$url" "$chunk_path" "$next_start" "$chunk_end" &
    pids+=("$!")
    chunk_count=$((chunk_count + 1))

    if (( ${#pids[@]} >= PARALLEL_DOWNLOADS )); then
      for pid in "${pids[@]}"; do
        wait "$pid"
      done
      pids=()
      printf '  completed %s chunks for %s\n' "$chunk_count" "$relative_path"
    fi

    next_start=$((chunk_end + 1))
  done

  for pid in "${pids[@]}"; do
    wait "$pid"
  done

  rm -f "$assembled"
  cp "$partial" "$assembled"
  for chunk_path in "${chunk_paths[@]}"; do
    cat "$chunk_path" >> "$assembled"
  done

  if ! verify_file "$assembled" "$expected_size" "$expected_sha"; then
    printf 'ERROR assembled file failed validation: %s\n' "$assembled" >&2
    return 1
  fi

  mv "$assembled" "$target"
  rm -f "$partial"
  for chunk_path in "${chunk_paths[@]}"; do
    rm -f "$chunk_path"
  done
  rmdir "$chunk_dir"
  printf 'DOWNLOADED %s\n' "$target"
}

download_chunk() {
  local url="$1"
  local chunk_path="$2"
  local range_start="$3"
  local range_end="$4"
  local expected_chunk_size=$((range_end - range_start + 1))
  local temporary_chunk="$chunk_path.tmp"

  if [[ -f "$chunk_path" ]] && [[ "$(file_size "$chunk_path")" == "$expected_chunk_size" ]]; then
    return
  fi

  rm -f "$temporary_chunk"
  curl \
    --fail \
    --location \
    --retry 8 \
    --retry-all-errors \
    --connect-timeout 30 \
    --speed-time 120 \
    --speed-limit 1024 \
    --range "$range_start-$range_end" \
    --proxy '' \
    --noproxy '*' \
    --silent \
    --show-error \
    --output "$temporary_chunk" \
    "$url"

  if [[ "$(file_size "$temporary_chunk")" != "$expected_chunk_size" ]]; then
    printf 'ERROR invalid chunk size: %s\n' "$temporary_chunk" >&2
    return 1
  fi

  mv "$temporary_chunk" "$chunk_path"
}

mkdir -p "$DATASET_DIR" "$REWARD_DIR"

printf 'Dataset target: %s\n' "$DATASET_DIR"
for entry in "${DATASET_ENTRIES[@]}"; do
  IFS='|' read -r relative_path expected_size expected_sha <<< "$entry"
  download_one "$DATASET_BASE_URL" "$relative_path" "$DATASET_DIR" "$expected_size" "$expected_sha"
done

printf 'Reward model target: %s\n' "$REWARD_DIR"
for entry in "${REWARD_ENTRIES[@]}"; do
  IFS='|' read -r relative_path expected_size expected_sha <<< "$entry"
  download_one "$REWARD_BASE_URL" "$relative_path" "$REWARD_DIR" "$expected_size" "$expected_sha"
done

printf 'ALL DOWNLOADS VERIFIED\n'
