# Tokenizer 对比文件

本目录保存用于 `scripts/tokenizer_inspect.py` 学习和对比的公开 `tokenizer.json`。
这里只下载词表和分词配置，没有下载任何模型权重。

## 当前可切换词表

### Qwen3.5

- 脚本名称：`qwen3.5`
- 模型：Qwen3.5-4B（Qwen3.5 系列共享词表）
- 发布时间：2026 年
- 许可证：Apache-2.0
- 来源：https://huggingface.co/Qwen/Qwen3.5-4B/blob/main/tokenizer.json
- 本地文件：`qwen3.5/tokenizer.json`
- 文件大小：12,807,982 bytes
- SHA-256：`5f9e4d4901a92b997e463c1f46055088b6cca5ca61a6522d1b9f64c4bb81cb42`
- 词表大小：248,044
- BPE merge 数量：247,587

### GLM-5

- 脚本名称：`glm5`
- 模型：GLM-5
- 发布时间：2026 年
- 许可证：MIT
- 来源：https://huggingface.co/zai-org/GLM-5/blob/main/tokenizer.json
- 本地文件：`glm5/tokenizer.json`
- 文件大小：20,217,442 bytes
- SHA-256：`19e773648cb4e65de8660ea6365e10acca112d42a854923df93db4a6f333a82d`
- 词表大小：154,820
- BPE merge 数量：321,649

### Step-3.7-Flash

- 脚本名称：`step3.7`
- 模型：Step-3.7-Flash
- 发布时间：2026 年 6 月
- 许可证：Apache-2.0
- 来源：https://huggingface.co/stepfun-ai/Step-3.7-Flash/blob/main/tokenizer.json
- 本地文件：`step3.7/tokenizer.json`
- 文件大小：9,976,972 bytes
- SHA-256：`b564c620eb77fa11d0926011c2202347d6cfc358d79724ee04ae7007e13636f0`
- 词表大小：128,000
- BPE merge 数量：127,741

### Hy-MT2

- 脚本名称：`hy-mt2`
- 模型：Hy-MT2-30B-A3B（Hy-MT2 系列共享词表）
- 发布时间：2026 年 5 月 21 日
- 许可证：Apache-2.0
- 来源：https://huggingface.co/tencent/Hy-MT2-30B-A3B/blob/main/tokenizer.json
- 官方 GitHub：https://github.com/Tencent-Hunyuan/Hy-MT2
- 本地文件：`hy-mt2/tokenizer.json`
- 文件大小：9,527,108 bytes
- SHA-256：`ad96ef9f641b79bb63807bea87cecf1dd0534325b463dad44cccbb3d0c571db7`
- 词表大小：120,000
- BPE merge 数量：119,758

## 项目自带词表

MiniMind-3 的词表仍位于 `../model/tokenizer.json`：

- 脚本名称：`minimind`
- 发布时间：2026 年
- 许可证：随本项目使用 Apache-2.0
- 词表大小：6,400
- BPE merge 数量：6,108

## 在脚本中切换

打开 `scripts/tokenizer_inspect.py`，在 `main()` 顶部用分号填写一个或多个名称：

```python
TOKENIZER_NAME = "minimind;qwen3.5;glm5;step3.7;hy-mt2"
```

英文分号 `;` 和中文分号 `；` 都支持。空项会忽略，重复名称只输出一次。可选值：

```python
TOKENIZER_NAME = "minimind"
TOKENIZER_NAME = "qwen3.5"
TOKENIZER_NAME = "glm5"
TOKENIZER_NAME = "step3.7"
TOKENIZER_NAME = "hy-mt2"
```

五个词表使用不同的预分词、Unicode 规范化和 BPE 配置。脚本会按照各自配置选择对应实现，不能只替换词表路径后继续套用 MiniMind 的切分规则。

## 尚未启用的初期候选

`gpt2/`、`qwen2.5/`、`smollm2/` 是筛选 2026 新模型之前下载的对比文件。目前未加入脚本切换菜单，也未删除。
