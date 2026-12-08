### 22.1 模型文件里实际存的啥？（safetensors · 分词器 · 量化）

> 学完前面的预训练与 SFT 后，模型变成了磁盘上的 `out/*.pth` 或 Hugging Face 目录。本组 **§22.1–§22.5** 带你把生产推理引擎的“引擎盖”彻底掀开——对照仓库里的 `scripts/convert_model.py` 与 `eval_llm.py`，看懂几十 GB 的权重怎样加载、怎样扛高并发。

很多第一次从 Hugging Face 或魔搭（ModelScope）下载大模型的人都会纳闷：**这玩意儿动不动几十上百 GB，里面是不是存了个庞大的“维基百科 + 问答数据库”，或者塞了几百万行 `if-else` Python 代码？**

都不是。如果把开源大模型文件夹打开，你会发现 **99.9% 的磁盘空间，全都是密密麻麻的小数矩阵（行话叫“权重张量”）**。就像把海量公开文本读完后，所有语感、逻辑和统计规律都被压缩进了几百亿个小数点里——用肉眼打开看，只能看到类似 `[0.014, -0.231, 0.882, ...]` 这样毫无可读性的数字表。

![图1 打开一个几十GB的开源大模型文件夹里面到底装了啥](notes_images/vllm_fig5_model_files.png)
*图 1：大模型目录解剖图——`.safetensors` 权重文件占 99.9% 体积，避开了老 `.bin` 的 `pickle` 风险；但分词器 / 处理器附带的自定义代码同样属于供应链信任边界。*

```mermaid
flowchart LR
  DIR["模型目录<br/>如 Qwen3.8-27B (~54 GB)"] --> CFG["config.json (几 KB)<br/>层数 / 维度 / 头数 / MoE"]
  DIR --> TOK["tokenizer + chat_template<br/>词典 · 对话模板 · 自定义脚本*"]
  DIR --> GEN["generation_config.json<br/>默认采样与停止符 ID"]
  DIR --> IDX["model.safetensors.index.json<br/>张量到分片的索引目录"]
  DIR --> W["model-00001..N.safetensors<br/>占 99.9% · 8B头+JSON+裸二进制"]
  DIR --> LIC["LICENSE<br/>许可证原文（按主体法审）"]
```

具体到文件，一个标准的 Hugging Face 推理模型目录（以 `Qwen3.8-27B` 为例）就是这 6 样东西：

- **`config.json`（几 KB）—— 建筑图纸**：写死了模型长啥样——多少层 Transformer、每层隐藏维度多大、有多少个注意力头、是不是 MoE、词表有多大、最大上下文多少。**推理框架（vLLM）自己带着“怎么算”的算子代码**，启动时看一眼这张图纸，就知道该搭个什么架子。
- **`tokenizer.json` + `tokenizer_config.json` + 处理器（几 MB）—— 词典与对话模板**：大模型根本不认识汉字和英文，只认识整数 ID。词典负责把“红头文件”切分成一串整数；里面的 **`chat_template`** 则规定了 `system / user / assistant` 该用什么控制符包起来（比如 `<|im_start|>user\n...<|im_end|>`）。*升级或换框架时，一旦 `chat_template` 配错，模型立马开始胡言乱语或停不下来！*
- **`generation_config.json`（1 KB）—— 默认答题习惯**：写着官方建议的 `temperature`、`top_p`，以及“看到哪个 Token ID 就该闭嘴停下来”（如 `<|im_end|>`）。
- **`model.safetensors.index.json`（几十 KB）—— 分片索引目录**：几十 GB 塞一个文件不好下载，官方通常会切成 `00001`、`00002`……每片 4~5 GB。这个索引表就像书的目录，告诉 vLLM“第 18 层的 K 投影矩阵在第 5 号分片里”。
- **`model-00001-of-00012.safetensors`（占 99.9%）—— 真正的“大脑”**：每个 `.safetensors` 文件结构极其干净——**开头 8 个字节**写“元数据头有多长”，紧接着一段 **纯 JSON 头** 说明每个矩阵叫啥名、啥形状（shape）、啥精度（BF16/FP8/INT4）、从第几个字节开始，后面全是**连续排列的裸二进制数值**。
- **`LICENSE`（几 KB）—— 许可证原文**：决定你能不能商用、能不能对外开 MaaS、需不需要署名，内网入库前须按 commit 归档法审。

#### 对照 MiniMind-3：教学 `.pth` 和生产 `.safetensors` 差在哪？

| 维度 | MiniMind-3 原生训练输出（`out/*.pth`） | 生产标准 HF 目录（`.safetensors`） |
| :--- | :--- | :--- |
| **典型体积** | 64M Dense FP16 约 `138 MB`（单文件） | 27B BF16 约 `54~56 GB`（多分片 4~5 GB/片） |
| **序列化机制** | PyTorch `torch.save`（底层 `pickle`） | 纯 JSON 头 + 连续裸二进制，**零代码执行** |
| **加载方式** | 整包反序列化进 CPU 内存再搬卡 | 支持操作系统 **`mmap` 内存映射**按片流式读 |
| **架构与词表** | 靠仓库 `model/model_minimind.py` 与 `model/` | 自包含 `config.json` + `tokenizer`（可经 `scripts/convert_model.py` 互转） |

#### 三个最常见追问

1. **为什么生产内网优先用 `.safetensors`，避开老 `.bin` / `.pt`？**  
   老 PyTorch 权重基于 Python `pickle` 序列化，加载时本质上在“执行反序列化指令”，恶意文件可挟带任意代码（即“带毒权重”）。`.safetensors` 只存纯 JSON + 裸数值，加载时**零代码执行**，还支持 `mmap` 零拷贝快读。
2. **用了 `.safetensors` 就绝对安全了吗？（容易漏掉的分词器信任边界！）**  
   **不是！整个模型目录未必都是纯静态数据。** 例如 [Qwen4-35B-A3B 官方参考分词器](https://huggingface.co/Qwen/Qwen4-35B-A3B#qwen4-tokenizer) 会加载**自定义代码**（`--trust-remote-code`），而且不同兼容模板/实现可能把同一句话切出不同的 Token ID。**稳妥的入库规矩**：把**权重、分词器、处理器、自定义 Python 脚本与推理插件**一起固定 commit、做代码审查与 SHA-256 哈希登记，并在离线环境跑一遍 Token ID 一致性对照！
3. **量化模型（FP8 / W8A8 / INT4 / GGUF）文件里多了啥？**  
   为了瘦身，把原本占 2 字节的 BF16 小数，压缩成占 1 字节的 FP8/INT8 或 0.5 字节的 INT4 整数；因为低位宽表示范围粗，文件里会按每 64/128 个数一组（或按通道/张量），额外存小数 **缩放因子（`scale` / `zero_point`）**，计算时反量化或走量化内核。不同后端偏好格式不同（如华为昇腾 A2 常见 `W8A8` / `W4A8`）；而 `ollama` / `llama.cpp` 常用的 **GGUF**，就是把图纸 + 词典 + 量化权重全部打包成单文件，方便个人电脑离线拷贝。

---

### 22.2 vLLM 是怎么把模型载入内存的？为啥这么吃显存？

几乎每个刚部署完 vLLM 的工程师，第一次敲 `nvidia-smi` 或 `npu-smi` 时都会吓一跳：  
**“我下载的 `Qwen3.8-27B` 才 54 GB，插了两张 64 GB 的昇腾 910B（一共 128 GB），怎么一条请求还没发，显存直接占满 115 GB（90%，新版 GPU 甚至接近 100%）了？！是不是内存泄漏了？”**

**放心，不是泄漏，是推理引擎故意“先把空桌全部摆好”——提前把空闲的 KV 缓存池划好了。**

![图2 vLLM启动加载6步流水线与显存预占拆解](notes_images/vllm_fig6_vllm_load.png)
*图 2：vLLM 启动加载 6 步流水线与显存真实拆解——区分上游 GPU `v0.34+` 与旧版/部分昇腾后端的默认预留策略，并注明 V1 默认抢占为重算（`recompute`）。*

```mermaid
flowchart LR
  S1["1. 读图纸与词典<br/>config.json / tokenizer"] --> S2["2. 磁盘 mmap 流式读<br/>按 index.json 读分片"]
  S2 --> S3["3. CPU 按并行切分<br/>TP 张量切块 / EP 专家分摊"]
  S3 --> S4["4. 写入 HBM 显存<br/>N-gram / Engram 可留主机内存"]
  S4 --> S5["5. 预跑摸底 Profile<br/>测激活峰值 + 捕获计算图"]
  S5 --> S6["6. 申请 KV 缓存块池<br/>按版本/后端策略切分 Block"]
```

#### `vllm serve` 启动时，后台干了哪 6 件事？

1. **读图纸、起进程**：先读 `config.json` 与 `tokenizer`。若配置了 `--tensor-parallel-size 2`（2 卡张量并行），就拉起 2 个 Worker 进程，各自绑定一张卡。
2. **磁盘流式读分片（`mmap`）**：根据 `model.safetensors.index.json`，用内存映射把 `.safetensors` 分片一段段读入操作系统页缓存，避免一次性 `malloc` 全量拷贝把主机内存顶爆。
3. **按并行策略切分权重**：
   - **张量并行（TP=2）**：把大矩阵按行或按列切成两半，1 号卡拿左半边、2 号卡拿右半边；
   - **专家并行（EP）**：针对 MoE 模型，把不同路由专家分摊到不同卡上，单步通过 All-to-All 通信汇总。
4. **搬进 NPU / GPU HBM 显存**：切好的分片经 PCIe / 机内高速互联搬进卡上 HBM（量化权重按需重排格式）。如果模型带有大型静态查表结构——如 **`Qwen4-35B-A3B` 的 20B N-gram 嵌入表**（vLLM 首发 FP8 示例中主体约 **39.7 GB**、N-gram 表约 **20.5 GB**；另 2B MTP 为可选投机预测头，不计入 N-gram 查表）或 **`DeepSeek-V4.1-Flash` 的 196B Engram 表**——引擎可将其留在**主机内存（RAM）**里按需查表；磁盘可保存离线制品，但**在线由 NVMe 直接查表需要推理引擎单独支持**。
5. **预跑摸底（Profile Run）+ 图捕获**：权重落卡后，vLLM 用假数据模拟跑一次高负载前向推理，实测中间**临时激活值（Activation）峰值**吃掉多少显存；同时捕获 **CUDA Graph / ACL Graph**（把零碎小算子打包成静态图，降低 CPU 逐个下发算子的延迟）。
6. **一次性划出 KV Cache 块池**：用可用显存上限减去权重、激活峰值和框架/图捕获开销，把剩余显存（例如图 2 中的 ~45 GB）**提前向驱动申请下来**，切成整齐的定长格子（KV Block），作为 KV 缓存池待命。

> **重要版本与硬件差异（切勿跨版本硬套 `0.90`！）**：  
> - **上游 `vLLM v0.34.0+`（CUDA / ROCm）**：依据 [v0.34.0 官方发布说明](https://github.com/vllm-project/vllm/releases/tag/v0.34.0)，默认根据图捕获和预热后的**实际余量**配置 KV，可扩展缓存模式下利用率参数默认 **`1.0`**；  
> - **旧版及部分昇腾插件后端**：仍常见固定比例 `--gpu-memory-utilization 0.90`（或显式指定值）。  
> **同卡混部提醒**：如果同一张卡上除了 vLLM 还要顺便塞一个 Embedding 或 OCR 服务，**务必手动下调利用率**（如 `0.65~0.75`），避免互相抢显存 OOM；实际预留行为以目标栈启动日志为准，**监控告警也绝不能简单写“裸 HBM > 90% 报警”**（而应看 KV 实际使用率 + 抢占次数 + 排队长度 + p95）。

#### 为啥这么吃内存？把账摊开一共 5 笔开销

| 内存区域 | 占在哪 | 干嘛用的 | 好不好省？（常见误区纠正） |
| :--- | :--- | :--- | :--- |
| **1. HBM 显存** | **模型权重本体** | 常驻卡上的浮点/量化矩阵（MoE 虽只激活少量专家，**全部骨干权重仍须常驻**） | 只能靠**量化**（BF16→FP8/W8A8/W4）或换小模型 |
| **2. HBM 显存** | **KV 缓存预留池** | 决定能同时扛多少并发、多长上下文（启动时为空，随请求动态写入） | 主要靠**利用率参数**控池大小；**调低 `--max-model-len` 仅限制单条请求最大上下文，不保证缩小整个 KV 预留池！** |
| **3. HBM 显存** | **激活值 / 草稿纸** | 前向计算每层产生的临时中间结果（像做乘法时的草稿纸） | 调小 `--max-num-batched-tokens` 可压低峰值 |
| **4. HBM 显存** | **框架上下文 + 图捕获** | CUDA/CANN 驱动、NCCL/HCCL 集合通信缓冲、Graph 缓存（数 GB ~ 十几 GB） | 实在紧张可 `--enforce-eager` 关图捕获，但吞吐会明显下降 |
| **5. 主机内存** | **CPU RAM**<br>（注意 `Atlas 800I A2` 为 **DDR4** 32 槽，非 DDR5；新款机型可选 DDR5） | ① 启动时多卡并行读分片与 OS 页缓存；<br>② **`Qwen4` N-gram（FP8 ~20.5 GB）/ `Engram` 静态查表**；<br>③ **KV 换出区（仅在启用时）**：按 [vLLM v0.30.0 抢占与内存调优文档](https://docs.vllm.ai/en/v0.30.0/configuration/optimization/#preemption)，**vLLM V1 默认抢占方式为重算（`recompute`）**，仅当目标后端实际启用换出（swap）或 CPU 卸载时才计入容量 | 采购须把 HBM、主机 RAM 型号/容量/通道数与 NVMe 分栏核定，别抠门 |

---

### 22.3 首次推理：Prefill 预填充、采样与 Decode 逐字解码

假设服务已经启动完毕。现在用户在 OA 里输入：**“帮我总结这份红头文件”**（连带正文一共约 **5,000 个 Token**），按下回车。到屏幕上蹦完最后一个句号，vLLM 内部完整跑了这 **7 步**：

![图3 首次推理全过程：Prefill预填充与Decode逐字解码](notes_images/vllm_fig7_prefill_decode.png)
*图 3：首次推理全景——Prefill（偏吃算力，决定首字延迟 TTFT）与 Decode（偏吃显存带宽，决定吐字间隔 TPOT）；Decode 阶段 Dense 模型低批需读取全量权重，而 MoE 模型的专家权重访问随路由和批大小变化。*

```mermaid
flowchart LR
  A["1. HTTP JSON<br/>messages 数组"] --> B["2. Chat Template<br/>拼控制符"]
  B --> C["3. Tokenizer<br/>文字 -> Token IDs"]
  C --> D["4. Embedding<br/>ID -> 高维向量"]
  D --> E["5. Prefill 预填充<br/>5000 tok 并行算 · 写 KV<br/>吐第 1 字 (TTFT)"]
  E --> F["6. Sampling 采样<br/>temperature / top_p"]
  F --> G["7. Decode 逐字解码<br/>复用 KV · 每次追 1 格<br/>SSE 推字 (TPOT)"]
  G -- "未命中 EOS / max_tokens" --> F
```

1. **套对话模板（Chat Template）**：把发来的 JSON `messages` 数组拼成一整串带控制符的文本，末尾补上 `<|im_start|>assistant\n`，告诉模型“轮到你接话了”。
2. **分词（Tokenizer）**：按词典把整段文字切分成整数数组，例如 `[151644, 108965, 29490, ...]`（中文一般 1~2 个汉字 ≈ 1 Token，5,000 Token 约 6,000~8,000 汉字）。
3. **向量查表（Embedding）**：拿着这 5,000 个整数，去词嵌入表里把每个 ID 换成一根高维浮点数向量（若是 `Qwen4-35B-A3B`，还会同步查主机内存里的 ~20B N-gram 表，给短语补上静态知识）。
4. **阶段一：Prefill（预填充 / 读题）—— 一口气读完，吐出第 1 个字**  
   把 5,000 个向量**一次性并行**送进几十层 Transformer（做“大矩阵 × 大矩阵”乘法）。这一步完成两件事：
   - 每一层算出的注意力中间结果 **K（Key）和 V（Value）** 立刻写入显存的 KV Cache 块；
   - 最后一个位置输出词表打分（Logits），经采样吐出回答的**第 1 个 Token**。  
   从按回车到看见第 1 个字的时间，就是 **TTFT（Time To First Token，首字延迟）**。
5. **采样（Sampling）—— 从十几万个候选词里挑哪一个？**  
   模型每次都会给词表里所有词算出概率分布（Softmax，对应 MiniMind 源码 `model/model_minimind.py` 的 `generate()`）：
   - `temperature = 0`（贪心解码 / `do_sample=False`）：永远挑概率最高的词，**最稳、最可复现**；
   - `temperature` 越高 / `top_p` 越宽：越容易从排名靠后的词里随机抽，文采更灵活但也更容易“编”。  
   *实践经验：NL2SQL、字段抽取、政策问答设 `temperature = 0 ~ 0.2`；公文初稿 / 创意写作可放宽至 `0.5 ~ 0.7`。推荐打开 [Lab 06 采样温度与 Top-P 实验室](#/lab/sampling) 亲手拖动滑块观察概率分布变化。*
6. **阶段二：Decode（逐字解码 / 写字）—— 成语接龙式逐字生成**  
   把刚吐出的第 1 个 Token 喂回模型，**前面 5,000 个字绝不重算，直接复用显存里的 KV Cache**！算出第 2 个字后再追加 1 格新 KV；再喂回第 2 个字算第 3 个字……循环往复，直到撞见 `<|im_end|>` 停止符或达到 `max_tokens`。每吐一个字的平均间隔就是 **TPOT（Time Per Output Token）**。
7. **反解码 + SSE 流式推送**：每产生一个整数 ID，Tokenizer 立刻反查词典变回汉字（遇到多字节 UTF-8 字符会等凑齐完整汉字），通过 HTTP SSE（Server-Sent Events）实时推给前端，呈现“打字机效果”。

#### 顺便看懂：为什么 vLLM 比自己用 PyTorch 写 `for` 循环快十几倍？

- **Continuous Batching（连续批处理）**：传统静态批处理像**大巴车**——一车 8 个人必须等写 2,000 字最慢的那位下车才发下一班，先写完的座位只能空着；vLLM 像**地铁**——谁先撞见 `<|im_end|>` 立刻下车腾位，站台里排队的新请求**下一个 Token 步直接插队上车**！
- **Chunked Prefill（分块预填充）**：有人一次上传 10 万字长文档，vLLM 把它切成 2K/4K 的小块，跟其他用户的 Decode 步穿插着算，防止全单位的打字机被一个人卡死。
- **PD 分离（Prefill-Decode Disaggregation）的底层逻辑**：

| 对比维度 | Prefill（预填充 / 读题） | Decode（解码 / 写字） |
| :--- | :--- | :--- |
| **计算形态** | 整段 Prompt 并行（矩阵 × 矩阵） | 每次推进 1 个新 Token（低批近似向量 × 矩阵） |
| **主要瓶颈** | **偏吃算力（Compute-bound）** | **偏吃显存带宽（Memory-bandwidth-bound）**；*注：**Dense 模型低批须搬全量权重**，而 **MoE 模型的实际专家权重访问随路由和批大小变化*** |
| **影响指标** | 首字延迟 **TTFT** | 吐字间隔 **TPOT** |
| **配套加速** | Chunked Prefill + 前缀缓存（APC） | Continuous Batching + 投机解码 / MTP |
| **硬件匹配思路** | 算力性价比高的卡（如昇腾 950PR） | 高访存带宽的卡（如昇腾 950DT） |

> *工程提示：PD 分离适合高并发长文档场景，但别把官方教程里的 PD 脚本直接搬上生产——例如 `vLLM-Ascend 0.30.0` 官方文档第 1 节明确标注其 PD 分离步骤仅为演示参考设计，客户侧生产建议采用 `MindIE Motor + vLLM-Ascend` 等编排方案，并在同一长短请求混合负载下与共置方案实测对比。*

---

### 22.4 vLLM 怎么记 Session 会话 ID？（无状态与前缀路由）

很多人以为大模型部署好后就像数据库或网页版 ChatGPT 一样，你传个 `session_id = "S001"` 给 vLLM，它就自动帮你记住了前面聊过啥。

**先说真相：标准的 vLLM OpenAI 兼容服务（`/v1/chat/completions`）本身是“无状态（Stateless）”的——它根本不存聊天记录，也没有数据库去记 `session_id`！**（MiniMind 的 `scripts/serve_openai_api.py` 也是完全一样的无状态协议设计。）

```mermaid
sequenceDiagram
  autonumber
  participant U as 前端 / OA 用户
  participant G as 业务中台 / 可信鉴权网关
  participant DB as Redis / PostgreSQL
  participant V as vLLM 副本 (无状态)
  U->>G: 第2轮: session_id=S001, "日志留多久?"
  G->>DB: 按 S001 读取历史 [sys, u1, a1]
  DB-->>G: 返回完整历史消息
  G->>G: 注入 cache_salt (按授权域覆盖调用方值)<br/>+ 按 S001 粘性路由选 1 号副本
  G->>V: POST /v1/chat/completions<br/>messages=[sys, u1, a1, u2]
  V->>V: 分配临时 request_id<br/>APC 命中驻留的 [sys,u1,a1] KV 块，只算 u2
  V-->>G: SSE 流式返回 a2（结束即销毁 request_id）
  G->>DB: 追写 u2, a2 至 S001
  G-->>U: 实时推送打字机回答
```

每次多轮对话在底层真实发生的事情：

1. **第 1 轮**：前端发 `session_id=S001, msg="什么是等保定级？"` 给**业务中台 / 可信鉴权网关**。中台把 `u1` 存进 **Redis / PostgreSQL**，把 `[sys, u1]` 发给 vLLM；收到回答 `a1` 后，再把 `a1` 存库。
2. **第 2 轮**：前端发 `session_id=S001, msg="日志要留多久？"`。中台拿着 `S001` 去库里把历史全部捞出来，**重新打包成完整的 `messages = [sys, u1, a1, u2]`** 发给 vLLM！（如果不把历史一起发过去，vLLM 只会一脸懵：“啥日志？”）
3. **vLLM 内部只认临时 `request_id`**：每来一次 HTTP 请求，vLLM 临时分配一个 `request_id`（如 `chatcmpl-9f2a...`）追踪本次排队、采样、流式返回和日志；**回答一结束，该请求上下文就释放了**。

#### 那第 10 轮把前 9 轮全发过去，岂不是每轮都重算几万字？

靠**两招配合**化解：
- **第一招（vLLM 内部）：自动前缀缓存（APC / Prefix Caching）**。虽然你把 `[sys, u1, a1, u2, a2, u3]` 全发过来了，但 vLLM 会对满格前缀算哈希——如果 `[sys, u1, a1, u2, a2]` 对应的 KV Block **当前仍驻留在显存池中**（未被 LRU 淘汰），直接**秒命中复用**，只计算最新那句 `u3`！（若已被 LRU 淘汰，则老老实实重算一遍。）
- **第二招（多副本网关层）：粘性路由（Session Affinity / KV-aware Routing）**。如果部署了 4 台 vLLM 副本，第 1 轮打到 1 号机、第 2 轮轮询打到 2 号机，2 号机里没有缓存就白算了。在网关层（如 `SGLang Rust Router` / `vLLM Production Stack` / NGINX 一致性哈希）把同一个 `session_id` 或相同前缀哈希尽量路由到同一台副本，就能最大化命中率。

#### 说大实话：如果 1 号机突然挂了怎么办？

- **下一轮对话能接续**：因为完整聊天记录存在业务中台的数据库里，下一轮请求切到 2 号机照样能接着聊（只是那一轮重算一遍前缀，首字稍慢）；
- **但正在推送中的流式连接仍可能中断！** 别轻信“无状态 = 业务零感知不断流”——必须提前设计网关重试边界（参考 [NGINX `proxy_next_upstream`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_next_upstream)）和前端断流提示；如果对话触发了**有副作用的工具调用**（如提交工单、写库、发通知），**必须配幂等键**，防止“已办理 → 回执中断 → 重试”造成重复办理！

![图4 Session会话ID存哪与PagedAttention分页前缀复用](notes_images/vllm_fig8_session_kv_paged.png)
*图 4：上篇拆解 `session_id` 真正归属与网关权威注入 `cache_salt`；下篇对比传统连续显存浪费与 PagedAttention 分页 + 前缀哈希共享（`v0.34+` 通用默认块长 `64` tokens，视后端而定）。*

---

### 22.5 KV 缓存、PagedAttention 与运维排障 6 问

#### （1）KV 缓存是啥？一个“活页读书笔记”的类比

Transformer 写回答时，每写 1 个新字，都要回头看前面所有字和当前字有多大关系（这就是自注意力机制）：

- **没有 KV Cache**：写第 1,001 个字时，把前 1,000 个字重新精读一遍；写第 1,002 个字时，把前 1,001 个字**又**重新精读一遍……越写越慢，计算量按平方 `O(L²)` 爆炸！
- **有了 KV Cache**：就像读长文件时，随手把每页的 **“索引标签（Key）”和“内容摘要（Value）”** 抄进活页笔记本。后面写新字时，只需要拿着当前字的 **“问题（Query）”** 去翻活页夹里的 K 和 V，再往末尾补一页新笔记就行。这是典型的 **“空间换时间”**（多花显存存历史 K/V，换取每步极速解码）！

#### （2）KV 缓存有多大？架构师手算公式（注意二进制 `KiB / MiB / GiB`！）

```text
单 Token KV 字节数 = 2 (K和V) × 注意力层数 × KV头数 × 单头维度 × 精度字节数
```

拿 **两个具体模型** 现场算一遍（按 `32K = 32,768` tokens）：

| 模型 | 层数 × KV头 × 单头维 × 精度 | 单 Token KV | 单条 32K 请求 KV | 16 并发 32K KV |
| :--- | :--- | :---: | :---: | :---: |
| **MiniMind-3 Dense（64M）** | `2 × 8 × 4 × 96 × 2 B`（FP16） | **12 KiB**（12,288 B） | **384 MiB** | **6 GiB** |
| **传统 27B/32B Dense 示例** | `2 × 64 × 8 × 128 × 2 B`（BF16） | **256 KiB**（262,144 B） | **8 GiB** | **128 GiB** |

*(16 个人同时聊 32K，传统 27B Dense 的 KV 缓存就要吃掉 **128 GiB**——比 54 GB 的模型权重本身还大两倍多！你可以立刻在 [Lab 05 KV 缓存计算器](#/lab/cache) 里把长度设为 `32768`、KV 头设为 `4` 验证 **384 MiB**，再切到 `8` 看它翻倍到 **768 MiB**；百万上下文混合架构对比见 [Lab 10 Qwen4 混合架构](#/lab/qwen4) 与 [§20.2](#/read/n-20-2)。)*

```mermaid
flowchart LR
  MHA["老代 MHA<br/>每 Q 头独享 K/V<br/>显存像气球膨胀"] --> GQA["GQA 分组共享<br/>多 Q 头共享 1 组 K/V<br/>砍掉 4~8 倍 (MiniMind/27B)"]
  GQA --> HYB["2026 新代架构<br/>DeepSeek CSA2+FP4 KV<br/>Qwen4 3:1 GatedDeltaNet+QSA"]
```

这下就彻底看懂 **2026 年新架构为什么都在动注意力机制的刀**：
- **老一代 MHA**（每个注意力头独享 K/V）：长上下文直接吹爆显存；
- **GQA**（分组共享 K/V，如 MiniMind-3 的 `8Q/4KV` 与主流 Dense）：砍掉 4~8 倍；
- **2026 新代稀疏 / 压缩 / 混合线性注意力**：
  - **`DeepSeek-V4.1-Flash`**：依据 [DeepSeek 技术报告](https://arxiv.org/html/2609.19969v1)，在特定压缩配置下 **`~890 B/token × 1,000,000 ≈ 0.89 GB`**——**⚠️ 务必注意：这仅描述全局 KV（global KV），滑动窗口状态、激活值与运行工作区须另算，绝不能当作整条 1M 请求的总显存！**
  - **`Qwen4-35B-A3B`**：40 层采用 **3:1 混合注意力**——30 层为固定显存大小 `O(1)` 的 **Gated DeltaNet** 线性注意力，只有 10 层稀疏注意力（QSA）需要按长度存 KV，长文档并发能力大幅跃升。

#### （3）PagedAttention 神在哪？（“饭店大包厢”vs 虚拟内存分页）

早期推理框架管 KV Cache 非常笨：来一个请求，因为它不知道模型最后会回答 10 个字还是 4,000 个字，只能**按最大长度一次性划出一整块连续显存**。就像去饭店吃饭，老板不管你来 2 个人还是 20 个人，全给你锁死 20 人大包厢——**实测 60%~80% 的显存浪费在空位和碎片夹缝里**。

vLLM 团队把操作系统课本里的 **“虚拟内存分页”** 搬了过来：
1. 把 KV 显存池切成无数个固定大小的小格子（**KV Block**）。**注意块长随版本与后端变化**：上游 **`vLLM v0.34+` 通用默认块长为 `64` tokens**（部分旧版或特定后端为 `16` 或 `128` tokens）；
2. 请求写到哪，就**按需领 1 个新格子**，物理位置完全不用挨着；
3. 每个请求配一张极小的 **Block Table（映射表）**，记着“我的逻辑第 0 块在物理 `P1`、第 1 块在物理 `P5`、第 2 块在物理 `P4`”；
4. 显存浪费只剩最后一个没填满的小格子，**大幅消除 60%~80% 的连续预分配碎片浪费**，同样几张卡，并发直接翻几倍！

```mermaid
flowchart TB
  subgraph TRAD["传统连续预分配（浪费 60%~80%）"]
    T1["请求 A: 实际用 300 tok ｜ 预留空位 3700 tok..."]
  end
  subgraph PAGED["PagedAttention 分页映射"]
    LA["请求 A Block Table<br/>0 -> P1 ｜ 1 -> P5 ｜ 2 -> P4"]
    LB["请求 B Block Table<br/>0 -> P1 (共享前缀!) ｜ 1 -> P2"]
    P1["物理块 P1 (共用 System)"]
    P2["物理块 P2 (B 独享)"]
    P4["物理块 P4 (A 独享)"]
    P5["物理块 P5 (A 独享)"]
    LA --> P1
    LA --> P5
    LA --> P4
    LB --> P1
    LB --> P2
  end
```

#### （4）前缀缓存（APC / RadixAttention）与多租户安全红线

既然显存已经切成了定长小格子，vLLM（APC）和 SGLang（RadixAttention）顺手把每个满格连同它前面的所有 Token 算了个**内容哈希（Prefix Hash）**。只要多个请求开头长得一样：
- 全单位共用的 2,000 字《公文格式 System Prompt》；
- 10 个人同时追问同一份 50 页《年度政府工作报告》PDF；
- 同一个用户多轮对话的前 N 轮历史；

它们在 Block Table 里**直接指向同一批物理 KV Block**，既省显存又跳过 Prefill，首字延迟大幅下降！

> **多租户安全红线（`cache_salt` 必须由可信网关强制注入！）**：  
> 如果一台 vLLM 同时服务**不同租户或不同授权域**，全局共享前缀缓存存在**计时侧信道风险**（攻击者通过测首字响应突然变快，反推“是不是有人刚查过某份敏感文件的前缀”）。依据 [vLLM 缓存隔离安全文档](https://docs.vllm.ai/en/v0.34.0/usage/security/#how-to-choose-a-salt-value)：  
> 1. **`cache_salt` 必须由可信鉴权网关按用户授权域生成并强制注入，覆盖调用方自传值**（绝不能信任前端自己传的 salt！）；  
> 2. **同一个委办局 / 部门内部也可能存在不同授权范围或密级**，不能粗暴按“部门名”一刀切；  
> 3. 涉密与非涉密场景须**物理分池**，不共用 KV Cache。

#### （5）附：运维排障 / 跟厂商对线 6 问速查

| 遇到啥现象 / 争论 | 底层根因 | 立刻怎么处理 |
| :--- | :--- | :--- |
| **一启动显存就占满 90%~100%** | 引擎按版本策略预留了空闲 KV 块池（不是内存泄漏） | 查启动日志确认版本行为（`v0.34+` GPU vs 旧/昇腾栈）；同卡混部其他模型时手动降利用率；**别对裸 HBM 预留持续报警** |
| **换框架或升级后胡言乱语 / 不停吐字** | `chat_template`、停止符 ID 或自定义分词器版本不一致 | 固定并审查分词器自定义代码与 `tokenizer_config.json`，离线跑 Token ID 一致性对照 |
| **第 1 个字等很久，后面吐字挺快** | 长 Prompt 的 **Prefill** 吃满算力 | 开 APC 前缀缓存 + Chunked Prefill；高并发评估生产级 PD 分离 |
| **第 1 个字很快，吐字像挤牙膏** | **Decode** 卡显存带宽，或卸载查表卡 PCIe / 主机内存 | 核查量化精度（W8A8/FP8/W4）、是否触发主机内存卸载及主机内存通道带宽 |
| **多轮对话越聊越卡、首字又变慢** | 没开粘性路由飘到冷副本，或旧前缀块已被 LRU 淘汰 | 网关开按 `session_id` / 前缀哈希的一致性路由；过长会话做摘要截断 |
| **报 `KV cache full / preempted`** | 并发 × 上下文撑爆 KV 池（**vLLM V1 默认触发重算**） | 控并发 `--max-num-seqs` 与单请求 `--max-model-len`、扩副本或测 FP8/INT8 KV 量化 |
#### 参考来源索引（2026-12 一手文档）

- **Qwen4-35B-A3B 分词器与 vLLM 实现**：[Hugging Face 模型卡](https://huggingface.co/Qwen/Qwen4-35B-A3B#qwen4-tokenizer) · [vLLM 首发博客](https://vllm.ai/blog/2026-12-04-qwen4-35b-a3b)
- **DeepSeek-V4.1-Flash 全局 KV 说明**：[arXiv 技术报告（2609.19969）](https://arxiv.org/html/2609.19969v1)
- **vLLM 官方文档**：[v0.34.0 发布说明（默认预留与块长 64）](https://github.com/vllm-project/vllm/releases/tag/v0.34.0) · [v0.30.0 抢占与内存调优（V1 默认重算）](https://docs.vllm.ai/en/v0.30.0/configuration/optimization/#preemption) · [缓存隔离安全文档（`cache_salt`）](https://docs.vllm.ai/en/v0.34.0/usage/security/#how-to-choose-a-salt-value)
- **昇腾硬件与 PD 说明**：[华为 Atlas 800I A2 整机规格（DDR4）](https://e.huawei.com/cn/products/computing/ascend/atlas-800i-a2) · [GLM-5.3-Flash 0.30.0 第一节](https://docs.vllm.ai/projects/ascend/en/v0.30.0/tutorials/models/GLM5.3-Flash.html#1-introduction) · [DeepSeek-V4.1-Flash 0.30.0 第一节](https://docs.vllm.ai/projects/ascend/en/v0.30.0/tutorials/models/DeepSeek-V4.1-Flash.html#1-introduction)
- **网关重试边界**：[NGINX `proxy_next_upstream`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_next_upstream)
