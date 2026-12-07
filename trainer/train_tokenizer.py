# 注：不建议再重复训练tokenizer（“词典”），MiniMind已自带，此脚本仅供学习和参考。基于不同词典训练的模型将导致输出完全不统一，降低社区的模型复用性
# Note: It is not recommended to re-train the tokenizer. MiniMind already includes one. This script is for learning and reference only. Training models with different tokenizers will lead to inconsistent outputs and reduce model reusability in the community.

# os 是 Python 标准库，这里用于创建目录和拼接跨平台文件路径。
import os

# json 是 Python 标准库，这里用于读取 JSONL 训练数据以及修改 tokenizer.json。
import json

# tokenizers 是 Hugging Face 的高性能分词库：
# - models：选择 BPE 等分词模型；
# - pre_tokenizers：在 BPE 之前执行 ByteLevel 预分词；
# - trainers：根据训练语料统计并生成 BPE 词表；
# - decoders：把 ByteLevel 内部字符还原为正常文本；
# - Tokenizer：把上述组件组合成完整分词器。
from tokenizers import decoders, models, pre_tokenizers, trainers, Tokenizer

# 训练文本的相对路径。脚本设计为从 trainer/ 目录启动，因此 `..` 指项目根目录。
DATA_PATH = '../dataset/sft_t2t_mini.jsonl'

# 新训练的学习用 Tokenizer 输出目录；不会覆盖项目正式使用的 model/ 目录。
TOKENIZER_DIR = '../model_learn_tokenizer/'

# 最终目标词表大小，包括基础字节、BPE 合并 Token 和特殊 Token。
VOCAB_SIZE = 6400

# 为聊天、工具、思考、多模态以及未来扩展预留的 Token 总数。
SPECIAL_TOKENS_NUM = 36

# 单次训练最多读取的语料行数；None 表示加载全部文本，整数（如 10000）表示只取前 N 行做快速演示。
MAX_LINES = None


# 这是一个生成器函数：它逐条产生训练文本，而不是一次把全部语料读进内存。
def get_texts(data_path):
    # 以 UTF-8 打开 JSONL；errors='ignore' 会跳过少量无法解码的异常字节。
    with open(data_path, 'r', encoding='utf-8', errors='ignore') as f:
        # enumerate() 同时返回从 0 开始的行号 i 和当前文本行 line。
        for i, line in enumerate(f):
            # MAX_LINES 为 None 时不设上限、读取全部语料；为整数时只取前 MAX_LINES 行。
            if MAX_LINES is not None and i >= MAX_LINES: break # 选10000行测试

            # try/except 防止某一行 JSON 损坏时让整个训练过程直接中断。
            try:
                # json.loads() 把当前 JSONL 字符串转换为 Python 字典。
                data = json.loads(line)

                # 从 conversations 数组中提取所有非空 content；role、tools 等字段不进入本次训练文本。
                contents = [item.get('content') for item in data.get('conversations', []) if item.get('content')]

                # 至少提取到一段文本时才交给 Tokenizer Trainer。
                if contents:
                    # yield 暂停函数并返回一条文本；同一对话的多轮 content 使用换行拼接。
                    yield "\n".join(contents)

            # 当前行不是合法 JSON 时忽略它，继续读取下一行。
            except json.JSONDecodeError:
                # continue 立即开始下一轮 for 循环。
                continue

# 训练并保存一个新的学习用 Tokenizer。
# data_path：JSONL 训练语料；tokenizer_dir：输出目录；vocab_size：目标词表大小；
# special_tokens_num：特殊及预留 Token 的总数，默认使用上面的 36。
def train_tokenizer(data_path, tokenizer_dir, vocab_size, special_tokens_num=SPECIAL_TOKENS_NUM):
    # 创建一个尚未训练的 BPE 模型。此时它还没有从语料中学到 merge 规则。
    tokenizer = Tokenizer(models.BPE())

    # ByteLevel 先把 UTF-8 字节映射成可打印字符；False 表示不自动在文本开头补空格。
    tokenizer.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False)

    # 这些是模型协议真正依赖的特殊 Token，编码时必须保持整体，不能被 BPE 拆开。
    special_tokens_list = [
        # 文本结束、对话消息开始、对话消息结束。
        "<|endoftext|>", "<|im_start|>", "<|im_end|>", 
        # 视觉对象引用、边界框和四边形位置标记。
        "<|object_ref_start|>", "<|object_ref_end|>", "<|box_start|>", "<|box_end|>", "<|quad_start|>", "<|quad_end|>", 
        # 视觉、图像、视频相关标记。
        "<|vision_start|>", "<|vision_end|>", "<|vision_pad|>", "<|image_pad|>", "<|video_pad|>", 
        # 音频与文本转语音相关标记。
        "<|audio_start|>", "<|audio_end|>", "<|audio_pad|>", "<tts_pad>", "<tts_text_bos>", "<tts_text_eod>", "<tts_text_bos_single>"
    ]

    # 这些 Token 用于 Tool Calling、工具返回内容和显式思考过程。
    additional_tokens_list = [
        # 包裹模型生成的工具调用 JSON。
        "<tool_call>", "</tool_call>",
        # 包裹外部工具执行后的返回值。
        "<tool_response>", "</tool_response>",
        # 包裹 reasoning/thinking 内容。
        "<think>", "</think>"
    ]

    # 用特殊 Token 总预算减去已经定义的数量，得到还可预留多少个 buffer Token。
    num_buffer = special_tokens_num - len(special_tokens_list + additional_tokens_list)

    # 列表推导式生成 <|buffer1|>、<|buffer2|>……，方便未来扩展时保留稳定 ID。
    buffer_tokens = [f"<|buffer{i}|>" for i in range(1, num_buffer + 1)] # 预留一定数量的token位置

    # 按顺序连接三个列表；这个顺序会直接影响特殊 Token 分配到的 ID。
    all_special_tokens = special_tokens_list + additional_tokens_list + buffer_tokens

    # 创建 BPE 训练器：它会统计相邻 ByteLevel Token 对并反复合并高频组合。
    trainer = trainers.BpeTrainer(
        # 训练停止时希望得到的总词表规模。
        vocab_size=vocab_size,
        # 在终端显示 BPE 统计和合并进度。
        show_progress=True,
        # 把 ByteLevel 的全部 256 种基础字节放进初始字母表，保证任意 UTF-8 输入都能表示。
        initial_alphabet=pre_tokenizers.ByteLevel.alphabet(),
        # 在训练开始前固定这些 Token，使它们不会被拆开且 ID 相对稳定。
        special_tokens=all_special_tokens
    )

    # get_texts() 返回惰性生成器，Trainer 会按需逐条读取文本。
    texts = get_texts(data_path)

    # 正式训练 BPE：统计语料中的相邻 Token 对并生成 vocab 与 merges。
    tokenizer.train_from_iterator(texts, trainer=trainer)

    # 设置 ByteLevel 解码器，使内部字符能还原成原始 UTF-8 字节和正常文字。
    tokenizer.decoder = decoders.ByteLevel()

    # 把协议级 Token 标记为真正的 special tokens；工具/思考/buffer 后面会按用途调整 special 标志。
    tokenizer.add_special_tokens(special_tokens_list)

    # 创建输出目录；exist_ok=True 表示目录已经存在时不报错。
    os.makedirs(tokenizer_dir, exist_ok=True)

    # 保存包含完整 pipeline 的 tokenizer.json。
    tokenizer.save(os.path.join(tokenizer_dir, "tokenizer.json"))

    # 单独保存 BPE 模型文件，通常会产生 vocab.json 和 merges.txt。
    tokenizer.model.save(tokenizer_dir)

    # 保存 tokenizer.json 的完整路径，后面需要再次读取并调整 added_tokens 元数据。
    tokenizer_json_path = os.path.join(tokenizer_dir, "tokenizer.json")

    # 读取刚保存的 tokenizer.json，转换成 Python 字典。
    with open(tokenizer_json_path, 'r', encoding='utf-8') as f:
        tokenizer_data = json.load(f)

    # 遍历 tokenizer.json 中所有额外 Token 的配置对象。
    for token_info in tokenizer_data.get('added_tokens', []):
        # Tool、Think 和 Buffer Token 不在 protocol special 列表中时，设置为普通 added token。
        if token_info['content'] not in special_tokens_list:
            token_info['special'] = False

    # 把调整后的配置重新写回 tokenizer.json。
    with open(tokenizer_json_path, 'w', encoding='utf-8') as f:
        # ensure_ascii=False 让中文和特殊字符直接可读；indent=2 让 JSON 便于查看。
        json.dump(tokenizer_data, f, ensure_ascii=False, indent=2)

    # Transformers 的 tokenizer_config.json 使用“Token ID 字符串 → Token 配置”映射。
    added_tokens_decoder = {}

    # enumerate() 给每个 Token 提供顺序 i；此处实际 ID 仍以 tokenizer.token_to_id() 查询结果为准。
    for i, token in enumerate(all_special_tokens):
        # 查询训练完成后该 Token 对应的真实整数 ID。
        idx = tokenizer.token_to_id(token)

        # tokenizer_config.json 的键需要使用字符串形式的 ID。
        added_tokens_decoder[str(idx)] = {
            # Token 的原始文本内容。
            "content": token,
            # False 表示匹配时不吞掉左侧空白。
            "lstrip": False,
            # False 表示该 Token 本身不经过 normalizer 修改。
            "normalized": False,
            # False 表示匹配时不吞掉右侧空白。
            "rstrip": False,
            # False 表示它不要求只在完整单词边界上匹配。
            "single_word": False,
            # 只有协议级 Token 标记为 special；Tool/Think/Buffer 作为普通 added token 保留。
            "special": True if token in special_tokens_list else False
        }

    # 下面生成 Transformers AutoTokenizer 需要的 tokenizer_config.json。
    config = {
        # False：编码普通文本时不自动在开头添加 BOS，Chat Template 会显式控制消息边界。
        "add_bos_token": False,
        # False：编码普通文本时不自动在结尾添加 EOS。
        "add_eos_token": False,
        # False：ByteLevel 不自动在首字符前补空格，与训练时的 pre_tokenizer 保持一致。
        "add_prefix_space": False,
        # 保存所有 added token 的 ID、文本和匹配属性。
        "added_tokens_decoder": added_tokens_decoder,
        # 把协议级特殊 Token 注册给 Transformers；endoftext 已单独作为 pad/unk，因此从这里排除。
        "additional_special_tokens": [t for t in special_tokens_list if t not in ["<|endoftext|>"]],
        # 对话开始 Token 同时作为 BOS Token。
        "bos_token": "<|im_start|>",
        # False：解码时尽量保留原始空格，不执行额外清理。
        "clean_up_tokenization_spaces": False,
        # 对话结束 Token 同时作为 EOS Token。
        "eos_token": "<|im_end|>",
        # 保留 Transformers Fast Tokenizer 的历史兼容行为。
        "legacy": True,
        # 声明允许的最大输入长度；这只是 Tokenizer 配置，不代表模型真实训练过 131072 长度。
        "model_max_length": 131072,
        # 使用 endoftext 作为批处理补齐 Token。
        "pad_token": "<|endoftext|>",
        # SentencePiece 额外参数；当前是 BPE，因此保持空字典用于接口兼容。
        "sp_model_kwargs": {},
        # False：连续特殊 Token 之间不自动插入空格。
        "spaces_between_special_tokens": False,
        # 理论上完整 ByteLevel 不需要未知字符；这里仍用 endoftext 兼容需要 unk_token 的接口。
        "unk_token": "<|endoftext|>",
        # 多模态图像占位 Token。
        "image_token": "<|image_pad|>",
        # 多模态音频占位 Token。
        "audio_token": "<|audio_pad|>",
        # 多模态视频占位 Token。
        "video_token": "<|video_pad|>",
        # 视觉内容开始标记。
        "vision_bos_token": "<|vision_start|>",
        # 视觉内容结束标记。
        "vision_eos_token": "<|vision_end|>",
        # 音频内容开始标记。
        "audio_bos_token": "<|audio_start|>",
        # 音频内容结束标记。
        "audio_eos_token": "<|audio_end|>",
        # Jinja Chat Template 负责把 messages 转成最终字符串：
        # 1. system/user/assistant 消息用 im_start/im_end 包裹；
        # 2. tools 被写入 <tools>，工具调用使用 <tool_call>；
        # 3. 工具返回值使用 <tool_response>；
        # 4. assistant 支持 reasoning_content 和 <think>；
        # 5. add_generation_prompt=True 时追加 assistant 开头，并根据 open_thinking 决定是否展开思考。
        "chat_template": "{%- if tools %}\n    {{- '<|im_start|>system\\n' }}\n    {%- if messages[0].role == 'system' %}\n        {{- messages[0].content + '\\n\\n' }}\n    {%- endif %}\n    {{- \"# Tools\\n\\nYou may call one or more functions to assist with the user query.\\n\\nYou are provided with function signatures within <tools></tools> XML tags:\\n<tools>\" }}\n    {%- for tool in tools %}\n        {{- \"\\n\" }}\n        {{- tool | tojson }}\n    {%- endfor %}\n    {{- \"\\n</tools>\\n\\nFor each function call, return a json object with function name and arguments within <tool_call></tool_call> XML tags:\\n<tool_call>\\n{\\\"name\\\": <function-name>, \\\"arguments\\\": <args-json-object>}\\n</tool_call><|im_end|>\\n\" }}\n{%- else %}\n    {%- if messages[0].role == 'system' %}\n        {{- '<|im_start|>system\\n' + messages[0].content + '<|im_end|>\\n' }}\n    {%- endif %}\n{%- endif %}\n{%- set ns = namespace(multi_step_tool=true, last_query_index=messages|length - 1) %}\n{%- for message in messages[::-1] %}\n    {%- set index = (messages|length - 1) - loop.index0 %}\n    {%- if ns.multi_step_tool and message.role == \"user\" and message.content is string and not(message.content.startswith('<tool_response>') and message.content.endswith('</tool_response>')) %}\n        {%- set ns.multi_step_tool = false %}\n        {%- set ns.last_query_index = index %}\n    {%- endif %}\n{%- endfor %}\n{%- for message in messages %}\n    {%- if message.content is string %}\n        {%- set content = message.content %}\n    {%- else %}\n        {%- set content = '' %}\n    {%- endif %}\n    {%- if (message.role == \"user\") or (message.role == \"system\" and not loop.first) %}\n        {{- '<|im_start|>' + message.role + '\\n' + content + '<|im_end|>' + '\\n' }}\n    {%- elif message.role == \"assistant\" %}\n        {%- set reasoning_content = '' %}\n        {%- if message.reasoning_content is string %}\n            {%- set reasoning_content = message.reasoning_content %}\n        {%- else %}\n            {%- if '</think>' in content %}\n                {%- set reasoning_content = content.split('</think>')[0].rstrip('\\n').split('<think>')[-1].lstrip('\\n') %}\n                {%- set content = content.split('</think>')[-1].lstrip('\\n') %}\n            {%- endif %}\n        {%- endif %}\n        {%- if true %}\n            {{- '<|im_start|>' + message.role + '\\n<think>\\n' + reasoning_content.strip('\\n') + '\\n</think>\\n\\n' + content.lstrip('\\n') }}\n        {%- endif %}\n        {%- if message.tool_calls %}\n            {%- for tool_call in message.tool_calls %}\n                {%- if (loop.first and content) or (not loop.first) %}\n                    {{- '\\n' }}\n                {%- endif %}\n                {%- if tool_call.function %}\n                    {%- set tool_call = tool_call.function %}\n                {%- endif %}\n                {{- '<tool_call>\\n{\"name\": \"' }}\n                {{- tool_call.name }}\n                {{- '\", \"arguments\": ' }}\n                {%- if tool_call.arguments is string %}\n                    {{- tool_call.arguments }}\n                {%- else %}\n                    {{- tool_call.arguments | tojson }}\n                {%- endif %}\n                {{- '}\\n</tool_call>' }}\n            {%- endfor %}\n        {%- endif %}\n        {{- '<|im_end|>\\n' }}\n    {%- elif message.role == \"tool\" %}\n        {%- if loop.first or (messages[loop.index0 - 1].role != \"tool\") %}\n            {{- '<|im_start|>user' }}\n        {%- endif %}\n        {{- '\\n<tool_response>\\n' }}\n        {{- content }}\n        {{- '\\n</tool_response>' }}\n        {%- if loop.last or (messages[loop.index0 + 1].role != \"tool\") %}\n            {{- '<|im_end|>\\n' }}\n        {%- endif %}\n    {%- endif %}\n{%- endfor %}\n{%- if add_generation_prompt %}\n    {{- '<|im_start|>assistant\\n' }}\n    {%- if open_thinking is defined and open_thinking is true %}\n        {{- '<think>\\n' }}\n    {%- else %}\n        {{- '<think>\\n\\n</think>\\n\\n' }}\n    {%- endif %}\n{%- endif %}",
        # 告诉 Transformers 使用 Rust Fast Tokenizer 包装，而不是某个 SentencePiece 慢速类。
        "tokenizer_class": "PreTrainedTokenizerFast"
    }

    # 在输出目录中创建 tokenizer_config.json，并以 UTF-8 写入。
    with open(os.path.join(tokenizer_dir, "tokenizer_config.json"), "w", encoding="utf-8") as f:
        # ensure_ascii=False 保留可读字符；indent=4 使用四空格格式化。
        json.dump(config, f, ensure_ascii=False, indent=4)

    # 提示 Tokenizer 训练和配置文件保存已经完成。
    print("Tokenizer training completed.")

# 训练完成后的验证函数：检查 Chat Template、编解码一致性、压缩率和流式字节解码。
def eval_tokenizer(tokenizer_dir):
    # 延迟导入 Transformers：只有进入验证阶段时才需要 AutoTokenizer。
    from transformers import AutoTokenizer

    # 从刚才生成的目录加载 tokenizer.json 和 tokenizer_config.json。
    tokenizer = AutoTokenizer.from_pretrained(tokenizer_dir)

    # 构造包含 system、user、assistant 的多轮对话，用于测试 Chat Template。
    messages = [
        # System 消息规定助手的整体行为。
        {"role": "system", "content": "你是一个优秀的聊天机器人，总是给我正确的回应！"},
        # 第一轮用户问题。
        {"role": "user", "content": '你来自哪里？'},
        # 第一轮助手回答。
        {"role": "assistant", "content": '我来自月球'},
        # 第二轮用户追问。
        {"role": "user", "content": '你到底来自哪里？'},
        # 第二轮助手回答。
        {"role": "assistant", "content": '我来自地球'}
    ]

    # apply_chat_template() 把结构化 messages 渲染成带 im_start/im_end/think 标记的字符串。
    new_prompt = tokenizer.apply_chat_template(
        # 传入待渲染的消息列表。
        messages,
        # False 表示只返回字符串，暂时不把它转换成 Token IDs。
        tokenize=False
    )

    # 打印分隔线，方便观察模板渲染结果。
    print('-'*100)

    # 输出完整 Chat Template 字符串。
    print(new_prompt)

    # 再打印一条分隔线。
    print('-'*100)

    # len(tokenizer) 包含基础 vocab 和所有 added tokens。
    print('tokenizer词表长度：', len(tokenizer))

    # 调用 tokenizer，把模板字符串编码成 input_ids 等模型输入字段。
    model_inputs = tokenizer(new_prompt)

    # 统计这一段完整多轮对话使用了多少个 Token。
    print('encoder长度：', len(model_inputs['input_ids']))

    # 保留特殊 Token 进行解码，才能准确比较解码字符串与模板字符串是否完全一致。
    response = tokenizer.decode(model_inputs['input_ids'], skip_special_tokens=False)

    # True 表示 encode → decode 没有丢失或篡改文本。
    print('decoder一致性：', response == new_prompt, "\n")

    # 开始下一组压缩率测试。
    print('-'*100)

    # 压缩率定义为原始字符数除以 Token 数；越大代表每个 Token 平均覆盖更多字符。
    print('压缩率测试（Chars/Tokens）：')

    # 选择中文、英文和中英混合文本，粗略观察不同语言的分词效率。
    test_texts = [
        # 中文样本 (约200字)
        "人工智能是计算机科学的一个分支，它企图了解智能的实质，并生产出一种新的能以人类智能相似的方式做出反应的智能机器，该领域的研究包括机器人、语言识别、图像识别、自然语言处理和专家系统等。人工智能从诞生以来，理论和技术日益成熟，应用领域也不断扩大，可以设想，未来人工智能带来的科技产品，将会是人类智慧的“容器”。人工智能可以对人的意识、思维的信息过程的模拟。人工智能不是人的智能，但能像人那样思考、也可能超过人的智能。",
        "星际航行是指在星系内甚至星系间的空间中进行的航行。由于宇宙空间极其广阔，传统的化学火箭动力在恒星间航行时显得力不从心。科学家们提出了多种方案，包括离子推进器、核热火箭、甚至是利用反物质作为能源的设想。此外，曲率驱动和虫洞旅行等科幻概念也在理论物理研究中被反复探讨。尽管目前人类的足迹仅限于月球，但随着核聚变技术和材料科学的突破，前往火星乃至更遥远的太阳系边缘将成为可能。",
        # 英文样本 (约200词/字符)
        "Large language models (LLMs) are a type of artificial intelligence (AI) trained on vast amounts of text data to understand and generate human-like language. These models use deep learning techniques, specifically transformers, to process and predict the next word in a sequence. LLMs like GPT-4, Llama, and Claude have demonstrated remarkable capabilities in coding, translation, and creative writing. However, they also face challenges such as hallucinations, where the model generates factually incorrect information, and the need for significant computational resources.",
        "The development of sustainable energy is crucial for the future of our planet. As climate change continues to impact global weather patterns, transitioning from fossil fuels to renewable sources like solar, wind, and hydroelectric power has become an urgent priority. Innovations in battery storage technology and smart grid management are essential to ensure a reliable energy supply. International cooperation and policy frameworks are also necessary to drive the global shift towards a greener economy and reduce carbon emissions.",
        # 混合样本
        "Python 是一种高级编程语言，以其简洁的语法和强大的生态系统而闻名。It is widely used in data science, machine learning, and web development. 开发者可以利用 NumPy, Pandas, and PyTorch 等库快速构建复杂的应用。学习 Python 的过程非常愉快，因为它的代码读起来就像英语一样。Whether you are a beginner or an expert, Python offers something for everyone.",
    ]
    
    # 累加每条样本的压缩率，最后计算简单算术平均值。
    total_compression = 0

    # enumerate() 让输出同时包含从 0 开始的下标 i 和当前测试文本。
    for i, text in enumerate(test_texts):
        # encode() 返回当前文本的 Token ID 列表。
        encoded = tokenizer.encode(text)

        # Token ID 列表长度就是该文本使用的 Token 数量。
        token_count = len(encoded)

        # Python len(str) 统计 Unicode 字符数量，不等同于 UTF-8 字节数。
        char_count = len(text)

        # 计算每个 Token 平均覆盖多少个字符。
        compression_ratio = char_count / token_count

        # 把当前压缩率加入总和。
        total_compression += compression_ratio

        # :4 和 :3 控制数字最小显示宽度，:.2f 保留两位小数。
        print(f"样本 {i+1} | 字符数: {char_count:4} | Tokens: {token_count:3} | 压缩率: {compression_ratio:.2f}")

    # 用压缩率总和除以样本数量，得到未按文本长度加权的简单平均值。
    print(f"平均压缩率: {total_compression / len(test_texts):.2f}")

    # 开始流式解码测试。
    print('-'*100)

    # ByteLevel Token 可能只包含一个汉字的部分 UTF-8 字节，需要缓存多个 Token 后再显示。
    print('流式解码（字节缓冲）测试：')

    # 取出前面 Chat Template 编码得到的全部 Token ID。
    input_ids = model_inputs['input_ids']

    # token_cache 保存尚未组成完整 UTF-8 文本的连续 Token ID。
    token_cache = []

    # 按生成顺序逐个模拟收到 Token ID。
    for tid in input_ids:
        # 把新 Token 放入缓存。
        token_cache.append(tid)

        # 尝试对当前缓存中的全部 Token 进行联合解码。
        current_decode = tokenizer.decode(token_cache)

        # \ufffd 是 Unicode 替换字符 `�`；没有它通常表示缓存已形成完整可显示文本。
        if current_decode and '\ufffd' not in current_decode:
            # 缓存只有一个 ID 时直接显示整数，否则显示完整 ID 列表。
            display_ids = token_cache[0] if len(token_cache) == 1 else token_cache

            # convert_ids_to_tokens() 展示每个 ID 对应的 ByteLevel 内部 Token 字符串。
            raw_tokens = [tokenizer.convert_ids_to_tokens(int(t)) for t in (token_cache if isinstance(token_cache, list) else [token_cache])]

            # 同时打印 ID、内部 Token 和最终可读文本，便于观察字节片段如何拼接。
            print(f'Token ID: {str(display_ids):15} -> Raw: {str(raw_tokens):20} -> Decode Str: {current_decode}')

            # 当前缓存已经成功显示，清空后等待下一段 Token。
            token_cache = []


# 只有直接运行这个文件时下面代码才执行；被其他模块 import 时不会自动训练。
if __name__ == '__main__':
    # 第一步：根据演示数据训练新 Tokenizer 并保存到 model_learn_tokenizer/。
    train_tokenizer(DATA_PATH, TOKENIZER_DIR, VOCAB_SIZE)

    # 第二步：加载刚生成的 Tokenizer，执行模板、压缩率与流式解码验证。
    eval_tokenizer(TOKENIZER_DIR)
