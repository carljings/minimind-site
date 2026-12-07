"""
这个脚本用于观察 MiniMind 的 UTF-8、ByteLevel 和 Token ID 转换过程。

它只使用 Python 标准库，可以切换 MiniMind、Qwen3.5、GLM-5、Step-3.7 和 Hy-MT2。

直接修改 main() 开头的 TOKENIZER_NAME、TEXT 或 TOKEN_ID，然后运行：
    python3 scripts/tokenizer_inspect.py
"""

# json 是 Python 自带的 JSON 模块，用来读取 model/tokenizer.json。
import json

# string 提供标准 ASCII 标点集合，Step-3.7 的预分词规则会使用它。
import string

# sys 提供与 Python 运行环境相关的功能，这里用它设置终端编码和输出错误信息。
import sys

# unicodedata 是 Python 自带的 Unicode 工具，用来区分文字、数字、空白和标点。
import unicodedata

# Path 是面向对象的路径工具，比手工拼接斜杠更容易兼容 macOS、Linux 和 Windows。
from pathlib import Path


# __file__ 表示当前脚本文件；resolve() 得到绝对路径；parents[1] 向上两级得到项目根目录。
PROJECT_ROOT = Path(__file__).resolve().parents[1]

# 这个字典保存可选词表名称及对应文件；修改 main() 中的名称即可切换。
TOKENIZER_FILES = {
    # minimind 使用当前项目 model 目录中的 6400 词表。
    "minimind": PROJECT_ROOT / "model" / "tokenizer.json",
    # minimind_learn_1w 是用 trainer/train_tokenizer.py 在 sft_t2t_mini 前 1 万行语料上自训的学习词表。
    "minimind_learn_1w": PROJECT_ROOT / "model_learn_tokenizer" / "tokenizer.json",
    # minimind_learn_full 是同一脚本在全量 sft_t2t_mini（约 90 万行）语料上自训的词表。
    "minimind_learn_full": PROJECT_ROOT / "model_learn_tokenizer_full" / "tokenizer.json",
    # qwen3.5 使用下载到 tokenizers/qwen3.5 的 2026 新词表。
    "qwen3.5": PROJECT_ROOT / "tokenizers" / "qwen3.5" / "tokenizer.json",
    # glm5 使用下载到 tokenizers/glm5 的 2026 新词表。
    "glm5": PROJECT_ROOT / "tokenizers" / "glm5" / "tokenizer.json",
    # step3.7 使用 2026 年 6 月发布的 Step-3.7-Flash 词表。
    "step3.7": PROJECT_ROOT / "tokenizers" / "step3.7" / "tokenizer.json",
    # hy-mt2 使用腾讯 2026 年 5 月开源的多语言翻译词表。
    "hy-mt2": PROJECT_ROOT / "tokenizers" / "hy-mt2" / "tokenizer.json",
}

# 不同 tokenizer 的预分词正则并不相同，这里为每个词表指定相应实现模式。
PRETOKENIZER_MODES = {
    # MiniMind 使用经典 GPT-2 ByteLevel 预分词方式。
    "minimind": "gpt2",
    # 两个自训词表与官方 MiniMind 使用完全相同的训练管线，因此同样走 GPT-2 ByteLevel 预分词。
    "minimind_learn_1w": "gpt2",
    "minimind_learn_full": "gpt2",
    # Qwen3.5 使用包含 Unicode Mark、数字逐个切分的新规则。
    "qwen3.5": "qwen3.5",
    # GLM-5 使用数字每 1～3 个为一组的新规则。
    "glm5": "glm5",
    # Step-3.7 使用独立的中日韩文字、标点和数字预分词规则。
    "step3.7": "step3.7",
    # Hy-MT2 与 Step-3.7 使用相同形态的多阶段预分词规则。
    "hy-mt2": "step3.7",
}


# def 用来定义函数；这个函数负责创建 ByteLevel 编码表和解码表。
def build_bytelevel_maps():
    """创建 GPT-2 ByteLevel 使用的“字节 ↔ 可打印 Unicode 字符”双向映射。"""

    # ByteLevel 会优先保留本身就适合显示的字节，下面三段范围来自 GPT-2 的映射规则。
    visible_bytes = (
        # ord("!") 把字符 `!` 变成整数编码；range 生成从 `!` 到 `~` 的整数序列。
        list(range(ord("!"), ord("~") + 1))
        # `+` 会把两个列表首尾连接，这里添加从 `¡` 到 `¬` 的字节。
        + list(range(ord("¡"), ord("¬") + 1))
        # 最后添加从 `®` 到 `ÿ` 的字节；三段合起来是可以直接显示的基础集合。
        + list(range(ord("®"), ord("ÿ") + 1))
    )

    # copy() 创建独立列表，避免后面对 byte_values 的修改影响 visible_bytes。
    byte_values = visible_bytes.copy()

    # unicode_values 与 byte_values 位置一一对应，保存每个字节要映射到的 Unicode 码点。
    unicode_values = visible_bytes.copy()

    # extra_index 记录已经为多少个“不可直接显示的字节”分配了新字符。
    extra_index = 0

    # range(256) 依次产生 0～255，因为一个字节总共只有 256 种取值。
    for byte_value in range(256):
        # 如果当前字节不在可直接显示的集合里，就需要给它分配一个额外可见字符。
        if byte_value not in visible_bytes:
            # append() 把当前字节值追加到 byte_values 列表末尾。
            byte_values.append(byte_value)

            # 从 Unicode 码点 256 开始分配占位字符，避免与前面的基础字符重复。
            unicode_values.append(256 + extra_index)

            # `+= 1` 等价于 extra_index = extra_index + 1，为下一个字节准备新位置。
            extra_index += 1

    # map(chr, unicode_values) 把整数码点变成字符；zip 把字节和字符按位置配对。
    encoder = dict(zip(byte_values, map(chr, unicode_values)))

    # 字典推导式把 encoder 的键和值互换，得到“可见字符 → 原始字节”的反向表。
    decoder = {visible: byte for byte, visible in encoder.items()}

    # return 可以一次返回两个对象；调用方可以分别接收 encoder 和 decoder。
    return encoder, decoder


# 调用上面的函数，并用“元组拆包”分别保存正向编码表与反向解码表。
BYTE_ENCODER, BYTE_DECODER = build_bytelevel_maps()


# 这个函数把普通字符串转换成 tokenizer.json 中看到的 ByteLevel 内部字符串。
def text_to_bytelevel(text):
    # encode("utf-8") 先把文本变成字节；循环逐字节查表；join 再把字符连接起来。
    return "".join(BYTE_ENCODER[byte] for byte in text.encode("utf-8"))


# 这个函数执行反方向转换：把 ByteLevel 内部字符串还原为 bytes 对象。
def bytelevel_to_bytes(value):
    # try 表示下面的代码可能失败，失败后会跳到对应的 except 分支。
    try:
        # 逐个字符查询 BYTE_DECODER，再用 bytes() 把整数序列组成真正的字节串。
        return bytes(BYTE_DECODER[char] for char in value)

    # 如果遇到映射表中不存在的字符，字典查询会抛出 KeyError。
    except KeyError as exc:
        # raise 主动抛出更容易理解的 ValueError；from exc 保留原始异常原因。
        raise ValueError(f"字符 {exc.args[0]!r} 不属于 ByteLevel 字母表") from exc


# 这个函数继续把 bytes 按 UTF-8 解码成用户能读懂的字符串。
def bytelevel_to_text(value):
    # 先调用前一个函数，得到 ByteLevel 字符背后真正保存的原始字节。
    raw_bytes = bytelevel_to_bytes(value)

    # 一个 token 可能刚好包含完整文字，也可能只包含某个汉字的一部分 UTF-8 字节。
    try:
        # 解码成功时返回三项：文本、原始字节、True；True 表示 UTF-8 字节是完整的。
        return raw_bytes.decode("utf-8"), raw_bytes, True

    # 字节不构成完整 UTF-8 文本时，decode 会抛出 UnicodeDecodeError。
    except UnicodeDecodeError:
        # errors="replace" 用 `�` 标记不完整片段，同时用 False 告诉调用方结果不完整。
        return raw_bytes.decode("utf-8", errors="replace"), raw_bytes, False


# 这个函数把 tokenizer.json 中不同格式的 merge 项统一转换成二元素元组。
def normalize_merge_pair(merge_pair):
    # 新版 tokenizer.json 可能直接使用 [左 token, 右 token] 列表。
    if isinstance(merge_pair, list):
        # tuple() 把列表变成可用作字典键的元组。
        return tuple(merge_pair)

    # 旧版 tokenizer.json 可能使用 "左token 右token" 字符串。
    if isinstance(merge_pair, str):
        # split(" ", 1) 只按第一个空格切分，得到左右两个 token。
        parts = merge_pair.split(" ", 1)

        # 正常 merge 必须恰好包含左右两个部分。
        if len(parts) == 2:
            # 返回统一的二元素元组格式。
            return tuple(parts)

    # 遇到不支持的格式时立即报错，避免静默计算出错误 Token ID。
    raise ValueError(f"无法识别 BPE merge 规则：{merge_pair!r}")


# 这个函数从指定 tokenizer.json 加载词表，同时读取 BPE 合并规则的优先级。
def load_vocab(tokenizer_json):
    # read_text() 以 UTF-8 读取文件内容；json.loads() 把 JSON 文本转换成 Python 字典。
    tokenizer_data = json.loads(tokenizer_json.read_text(encoding="utf-8"))

    # 连续使用字典键，进入 tokenizer 配置的 model.vocab 节点。
    vocab = tokenizer_data["model"]["vocab"]

    # 原词表是 token → id；这里用字典推导式创建 id → token，方便按 ID 反向查询。
    id_to_token = {token_id: token for token, token_id in vocab.items()}

    # enumerate() 会给每条 merge 规则附上从 0 开始的序号；序号越小，合并优先级越高。
    merge_ranks = {
        # normalize_merge_pair() 兼容字符串和列表两种 merge 保存格式。
        normalize_merge_pair(merge_pair): rank
        # 依次遍历 tokenizer.json 中保存的全部 BPE merge 规则。
        for rank, merge_pair in enumerate(tokenizer_data["model"]["merges"])
    }

    # 读取 tokenizer 的 normalizer；Qwen3.5 使用 NFC，另外两者没有 normalizer。
    normalizer = tokenizer_data.get("normalizer")

    # 默认把 normalizer 类型设为 None。
    normalizer_type = None

    # normalizer 存在时进一步判断它是否真的包含操作。
    if normalizer:
        # 空 Sequence 不会改变文本，因此仍按没有 normalizer 处理。
        if normalizer.get("type") == "Sequence" and not normalizer.get("normalizers"):
            # 显式保留 None，表示输入无需规范化。
            normalizer_type = None

        # 非空 normalizer 记录实际类型，例如 Qwen3.5 的 NFC。
        else:
            # 保存 normalizer 类型字符串。
            normalizer_type = normalizer.get("type")

    # 保存本脚本需要遵循的 tokenizer 模型选项。
    tokenizer_options = {
        # 记录经过上面判断得到的有效 normalizer 类型。
        "normalizer_type": normalizer_type,
        # GLM-5 启用 ignore_merges，预分词片段已在词表中时应直接使用完整 token。
        "ignore_merges": bool(tokenizer_data["model"].get("ignore_merges", False)),
    }

    # 同时返回词表、反向词表、BPE 优先级和影响编码行为的选项。
    return vocab, id_to_token, merge_ranks, tokenizer_options


# 这个函数按照 tokenizer.json 的 normalizer 配置规范化输入文本。
def normalize_input_text(text, normalizer_type):
    # 没有 normalizer 时保持原文不变。
    if normalizer_type is None:
        # 直接返回原始字符串。
        return text

    # Qwen3.5 使用 NFC，把可组合的字符序列转换成规范组合形式。
    if normalizer_type == "NFC":
        # unicodedata.normalize() 是 Python 标准库提供的 Unicode 规范化实现。
        return unicodedata.normalize("NFC", text)

    # 本脚本只为当前三个词表实现它们实际用到的 normalizer。
    raise ValueError(f"暂不支持 normalizer：{normalizer_type}")


# 这个函数把字符分成 letter、number、space、other 四类，模拟 ByteLevel 预分词规则。
def get_character_kind(char):
    # isspace() 对空格、换行、制表符等空白字符返回 True。
    if char.isspace():
        # 返回字符串 "space"，让调用方知道这是空白字符。
        return "space"

    # unicodedata.category() 返回 Unicode 类别，例如中文汉字属于 Lo（Letter, other）。
    category = unicodedata.category(char)

    # startswith("L") 表示该字符属于任意一种 Unicode Letter。
    if category.startswith("L"):
        # 返回 letter，中文和英文字母都会进入这一类。
        return "letter"

    # startswith("N") 表示该字符属于任意一种 Unicode Number。
    if category.startswith("N"):
        # 返回 number，普通数字和其他 Unicode 数字都会进入这一类。
        return "number"

    # 既不是文字、数字也不是空白时，统一归为标点或其他符号。
    return "other"


# 这个函数判断字符能否归入现代 tokenizer 正则中的“文字”部分。
def is_modern_letter(char, include_marks):
    # 读取字符的 Unicode 类别。
    category = unicodedata.category(char)

    # 所有 L 开头的类别都属于 Unicode Letter。
    if category.startswith("L"):
        # 中文、英文等普通文字直接返回 True。
        return True

    # Qwen3.5 还把 M 开头的组合附加符号视作文字的一部分。
    if include_marks and category.startswith("M"):
        # 当前字符是 Qwen3.5 允许跟随文字的 Unicode Mark。
        return True

    # 其他字符不属于当前 tokenizer 的文字组。
    return False


# 这个函数实现 Qwen3.5 和 GLM-5 使用的现代 Unicode 预分词规则。
def split_modern_bytelevel_bpe(text, digit_group_size, include_marks):
    # pieces 按顺序保存预分词片段，BPE 不会跨片段合并。
    pieces = []

    # index 表示当前扫描位置。
    index = 0

    # 新规则对这些英文缩写执行不区分大小写的独立切分。
    contractions = ("'s", "'t", "'re", "'ve", "'m", "'ll", "'d")

    # 逐字符扫描，直到到达输入末尾。
    while index < len(text):
        # 默认尚未发现英文缩写。
        matched_contraction = None

        # 逐个检查所有缩写形式。
        for contraction in contractions:
            # 取出同样长度的原文片段，并通过 lower() 实现不区分大小写比较。
            candidate = text[index:index + len(contraction)]

            # 匹配成功时记录原文中的实际大小写形式。
            if candidate.lower() == contraction:
                # 保存匹配结果。
                matched_contraction = candidate

                # 当前缩写已经找到，不再继续检查。
                break

        # 匹配到缩写时，把它作为单独片段。
        if matched_contraction is not None:
            # 添加缩写片段。
            pieces.append(matched_contraction)

            # 跳过已处理的缩写字符。
            index += len(matched_contraction)

            # 继续下一轮扫描。
            continue

        # 现代规则允许一个非换行、非文字、非数字字符附着在后面的文字片段前。
        if (
            # 确保后面至少还有一个字符。
            index + 1 < len(text)
            # 前缀不能是回车或换行。
            and text[index] not in "\r\n"
            # 前缀本身不能已经是文字。
            and not is_modern_letter(text[index], include_marks)
            # 前缀本身不能是数字。
            and not unicodedata.category(text[index]).startswith("N")
            # 前缀后面的字符必须是文字或允许的 Mark。
            and is_modern_letter(text[index + 1], include_marks)
        ):
            # end 从第一个实际文字的下一个位置开始。
            end = index + 2

            # 连续文字与 Mark 都归入当前片段。
            while end < len(text) and is_modern_letter(text[end], include_marks):
                # end 向后移动一个字符。
                end += 1

            # 保存“一个前缀字符 + 连续文字”。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 当前文字片段已经完成。
            continue

        # 普通文字从当前位置开始连续收集。
        if is_modern_letter(text[index], include_marks):
            # end 从下一个字符开始。
            end = index + 1

            # 收集所有连续文字或 Mark。
            while end < len(text) and is_modern_letter(text[end], include_marks):
                # end 向后移动。
                end += 1

            # 保存文字片段。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 开始下一轮。
            continue

        # Unicode N 类别表示数字；Qwen3.5 每个数字一组，GLM-5 每 1～3 个一组。
        if unicodedata.category(text[index]).startswith("N"):
            # end 至多向后移动 digit_group_size 个数字字符。
            end = index + 1

            # 在不超过组大小的前提下继续收集连续数字。
            while (
                # 不能越过输入末尾。
                end < len(text)
                # 当前组长度必须小于允许的最大值。
                and end - index < digit_group_size
                # 下一个字符仍然必须属于 Unicode Number。
                and unicodedata.category(text[end]).startswith("N")
            ):
                # end 向后移动。
                end += 1

            # 保存当前数字组。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 数字组处理完成。
            continue

        # 识别“可选普通空格 + 连续标点或其他非空白符号”。
        has_leading_space = (
            # 当前字符必须是普通 ASCII 空格。
            text[index] == " "
            # 空格后必须还有字符。
            and index + 1 < len(text)
            # 后一个字符不能是空白。
            and not text[index + 1].isspace()
            # 后一个字符不能是文字。
            and not is_modern_letter(text[index + 1], include_marks)
            # 后一个字符不能是数字。
            and not unicodedata.category(text[index + 1]).startswith("N")
        )

        # 当前字符本身若是非空白、非文字、非数字，也属于标点或符号片段。
        is_other = (
            # 当前字符不能是空白。
            not text[index].isspace()
            # 当前字符不能是文字。
            and not is_modern_letter(text[index], include_marks)
            # 当前字符不能是数字。
            and not unicodedata.category(text[index]).startswith("N")
        )

        # 满足任一条件时开始收集标点片段。
        if has_leading_space or is_other:
            # 有前导空格时从空格后开始检查符号，否则从当前字符开始。
            end = index + 1 if has_leading_space else index

            # 连续收集所有非空白、非文字、非数字字符。
            while (
                # 不能越过输入末尾。
                end < len(text)
                # 当前字符不能是空白。
                and not text[end].isspace()
                # 当前字符不能是文字。
                and not is_modern_letter(text[end], include_marks)
                # 当前字符不能是数字。
                and not unicodedata.category(text[end]).startswith("N")
            ):
                # end 向后移动。
                end += 1

            # 新规则允许标点片段继续吸收紧随其后的回车或换行。
            while end < len(text) and text[end] in "\r\n":
                # 把连续换行纳入当前片段。
                end += 1

            # 保存标点片段。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 标点片段处理完成。
            continue

        # 剩余情况是空白字符，从当前位置开始寻找连续空白的结尾。
        end = index + 1

        # 收集连续空白。
        while end < len(text) and text[end].isspace():
            # end 向后移动。
            end += 1

        # 默认不需要把最后一个空白留给后续片段。
        leave_last_whitespace = False

        # 空白后仍有文本时，判断最后一个空白能否成为后续片段的可选前缀。
        if end < len(text):
            # 文字规则允许一个非换行前缀字符。
            if text[end - 1] not in "\r\n" and is_modern_letter(text[end], include_marks):
                # 把最后一个空白留到下一轮。
                leave_last_whitespace = True

            # 标点规则只允许一个普通 ASCII 空格作为前缀。
            elif text[end - 1] == " " and not unicodedata.category(text[end]).startswith("N"):
                # 后一个字符还必须不是文字。
                if not is_modern_letter(text[end], include_marks):
                    # 把最后一个空格留到下一轮。
                    leave_last_whitespace = True

        # 需要保留最后一个空白时，只保存它前面的部分。
        if leave_last_whitespace:
            # 前面确实存在其他空白时才添加片段。
            if end - 1 > index:
                # 保存最后一个空白之前的部分。
                pieces.append(text[index:end - 1])

            # 下一轮从被保留的最后一个空白开始。
            index = end - 1

        # 不需要保留时保存整个空白片段。
        else:
            # 添加完整空白。
            pieces.append(text[index:end])

            # 从空白片段末尾继续。
            index = end

    # 返回全部现代预分词片段。
    return pieces


# 这个函数判断字符是否位于 Step-3.7 单独切分的中日韩文字范围。
def is_step37_cjk(char):
    # ord() 把字符转换成 Unicode 码点整数，便于判断范围。
    codepoint = ord(char)

    # 判断是否属于常用中日韩统一表意文字范围。
    is_han = ord("一") <= codepoint <= ord("龥")

    # 判断是否属于平假名范围。
    is_hiragana = ord("぀") <= codepoint <= ord("ゟ")

    # 判断是否属于片假名范围。
    is_katakana = ord("゠") <= codepoint <= ord("ヿ")

    # 三个范围满足任意一个，就按 Step-3.7 的 CJK 片段处理。
    return is_han or is_hiragana or is_katakana


# 这个函数判断字符是否属于 Step-3.7 正则中的 Unicode Letter 或 Mark。
def is_step37_letter_or_mark(char):
    # 读取 Unicode 类别。
    category = unicodedata.category(char)

    # L 表示文字，M 表示组合附加符号。
    return category.startswith("L") or category.startswith("M")


# 这个函数判断字符是否属于 Unicode Punctuation 或 Symbol。
def is_punctuation_or_symbol(char):
    # 读取 Unicode 类别。
    category = unicodedata.category(char)

    # P 表示标点，S 表示符号。
    return category.startswith("P") or category.startswith("S")


# 这个函数执行 Step-3.7 第一阶段：把连续数字按每 1～3 个隔离出来。
def isolate_step37_digits(text):
    # segments 保存 (片段文本, 是否已隔离) 二元组。
    segments = []

    # index 表示当前扫描位置。
    index = 0

    # 扫描完整段输入。
    while index < len(text):
        # 数字按 1～3 个字符组成一个隔离片段。
        if unicodedata.category(text[index]).startswith("N"):
            # end 从当前数字下一位开始。
            end = index + 1

            # 最多继续接收两个连续数字。
            while (
                # 不能越过文本末尾。
                end < len(text)
                # 当前数字组长度必须小于 3。
                and end - index < 3
                # 下一个字符仍然必须是数字。
                and unicodedata.category(text[end]).startswith("N")
            ):
                # end 向后移动。
                end += 1

            # True 表示该数字片段已经隔离，后续阶段不能跨过它重新组合。
            segments.append((text[index:end], True))

            # 更新扫描位置。
            index = end

            # 开始下一轮。
            continue

        # 非数字部分连续收集到下一个数字之前。
        end = index + 1

        # 查找下一个数字或文本末尾。
        while end < len(text) and not unicodedata.category(text[end]).startswith("N"):
            # end 向后移动。
            end += 1

        # False 表示该片段还需要进入后续 CJK 和正则切分阶段。
        segments.append((text[index:end], False))

        # 更新扫描位置。
        index = end

    # 返回第一阶段结果。
    return segments


# 这个函数执行 Step-3.7 第二阶段：在未隔离片段中单独隔离连续 CJK 字符。
def isolate_step37_cjk(segments):
    # result 保存第二阶段输出。
    result = []

    # 逐个处理第一阶段片段。
    for segment, is_isolated in segments:
        # 已隔离的数字片段原样保留。
        if is_isolated:
            # 不允许后续规则跨过该片段。
            result.append((segment, True))

            # 继续下一个片段。
            continue

        # index 从当前非数字片段开头扫描。
        index = 0

        # 扫描当前片段全部字符。
        while index < len(segment):
            # CJK 字符连续组成一个新的隔离片段。
            if is_step37_cjk(segment[index]):
                # end 从下一个字符开始。
                end = index + 1

                # 收集连续 CJK 字符。
                while end < len(segment) and is_step37_cjk(segment[end]):
                    # end 向后移动。
                    end += 1

                # True 表示 CJK 片段已经隔离。
                result.append((segment[index:end], True))

                # 更新扫描位置。
                index = end

                # 开始下一轮。
                continue

            # 非 CJK 内容连续收集到下一个 CJK 字符之前。
            end = index + 1

            # 查找下一个 CJK 字符或片段末尾。
            while end < len(segment) and not is_step37_cjk(segment[end]):
                # end 向后移动。
                end += 1

            # False 表示该部分仍需进入第三阶段正则切分。
            result.append((segment[index:end], False))

            # 更新扫描位置。
            index = end

    # 返回第二阶段结果。
    return result


# 这个函数实现 Step-3.7 第三阶段的 Unicode 文字、标点和空白切分。
def split_step37_final_segment(text):
    # pieces 保存最终预分词片段。
    pieces = []

    # index 保存当前扫描位置。
    index = 0

    # 循环直到处理完整段输入。
    while index < len(text):
        # 数字先按每 1～3 个连续数字分组。
        if unicodedata.category(text[index]).startswith("N"):
            # end 从当前数字的下一位开始。
            end = index + 1

            # 最多继续接收两个数字，使组长度不超过 3。
            while (
                # 不能越过文本末尾。
                end < len(text)
                # 当前数字组长度必须小于 3。
                and end - index < 3
                # 下一个字符仍须是 Unicode Number。
                and unicodedata.category(text[end]).startswith("N")
            ):
                # end 向后移动。
                end += 1

            # 保存数字组。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 开始下一轮。
            continue

        # 中日韩文字在 Step-3.7 中先被隔离为连续片段。
        if is_step37_cjk(text[index]):
            # end 从下一个字符开始。
            end = index + 1

            # 收集连续 CJK 字符。
            while end < len(text) and is_step37_cjk(text[end]):
                # end 向后移动。
                end += 1

            # 保存 CJK 片段。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # CJK 片段处理完成。
            continue

        # Step-3.7 会把一个 ASCII 标点与紧随其后的 ASCII 英文字母组合起来。
        if (
            # 当前字符必须属于标准 ASCII 标点集合。
            text[index] in string.punctuation
            # 标点后必须还有字符。
            and index + 1 < len(text)
            # 后一个字符必须是 ASCII 英文字母。
            and text[index + 1].isascii()
            # isalpha() 判断它是否为字母。
            and text[index + 1].isalpha()
        ):
            # end 从第一个英文字母的下一位开始。
            end = index + 2

            # 收集后续连续 ASCII 英文字母。
            while (
                # 不能越过末尾。
                end < len(text)
                # 字符必须是 ASCII。
                and text[end].isascii()
                # 字符必须是字母。
                and text[end].isalpha()
            ):
                # end 向后移动。
                end += 1

            # 保存“标点 + 英文字母”片段。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 开始下一轮。
            continue

        # 普通文字规则允许一个非换行、非文字、非标点、非符号字符作为前缀。
        if (
            # 后面必须至少还有一个字符。
            index + 1 < len(text)
            # 前缀不能是回车或换行。
            and text[index] not in "\r\n"
            # 前缀不能属于 Unicode Letter。
            and not unicodedata.category(text[index]).startswith("L")
            # 前缀不能属于 Unicode Punctuation 或 Symbol。
            and not is_punctuation_or_symbol(text[index])
            # 后一个字符必须属于 Letter 或 Mark。
            and is_step37_letter_or_mark(text[index + 1])
        ):
            # end 从第一个 Letter 或 Mark 后开始。
            end = index + 2

            # 收集连续 Letter 或 Mark。
            while end < len(text) and is_step37_letter_or_mark(text[end]):
                # end 向后移动。
                end += 1

            # 保存前缀与文字片段。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 开始下一轮。
            continue

        # 没有前缀的普通 Letter 或 Mark 连续组成一段。
        if is_step37_letter_or_mark(text[index]):
            # end 从下一个字符开始。
            end = index + 1

            # 收集连续 Letter 或 Mark。
            while end < len(text) and is_step37_letter_or_mark(text[end]):
                # end 向后移动。
                end += 1

            # 保存文字片段。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 当前片段处理完成。
            continue

        # 标点和符号规则允许一个普通空格作为前缀。
        has_leading_space = (
            # 当前字符必须是普通空格。
            text[index] == " "
            # 空格后必须还有字符。
            and index + 1 < len(text)
            # 后一个字符必须属于标点或符号。
            and is_punctuation_or_symbol(text[index + 1])
        )

        # 当前字符本身是否属于标点或符号。
        is_current_punctuation = is_punctuation_or_symbol(text[index])

        # 满足任意条件时收集标点和符号片段。
        if has_leading_space or is_current_punctuation:
            # 有前导空格时跳过空格开始检查，否则从当前字符开始。
            end = index + 1 if has_leading_space else index

            # 收集连续 Unicode 标点和符号。
            while end < len(text) and is_punctuation_or_symbol(text[end]):
                # end 向后移动。
                end += 1

            # Step-3.7 允许标点片段吸收紧随其后的换行。
            while end < len(text) and text[end] in "\r\n":
                # end 向后移动。
                end += 1

            # 保存标点或符号片段。
            pieces.append(text[index:end])

            # 更新扫描位置。
            index = end

            # 开始下一轮。
            continue

        # 空白字符从当前位置开始连续收集。
        if text[index].isspace():
            # end 从下一个位置开始。
            end = index + 1

            # 收集连续空白。
            while end < len(text) and text[end].isspace():
                # end 向后移动。
                end += 1

            # 默认不为下一片段保留最后一个空白。
            leave_last_whitespace = False

            # 空白后仍有文本时检查可选前缀规则。
            if end < len(text):
                # 普通文字允许一个非换行、非标点、非符号前缀。
                if (
                    # 最后一个空白不能是换行。
                    text[end - 1] not in "\r\n"
                    # 后一个字符必须是 Letter 或 Mark。
                    and is_step37_letter_or_mark(text[end])
                ):
                    # 为文字片段保留最后一个空白。
                    leave_last_whitespace = True

                # 标点片段允许一个普通 ASCII 空格前缀。
                elif text[end - 1] == " " and is_punctuation_or_symbol(text[end]):
                    # 为标点片段保留最后一个空格。
                    leave_last_whitespace = True

            # 需要保留最后一个空白时只保存前面的部分。
            if leave_last_whitespace:
                # 前面存在其他空白时才添加片段。
                if end - 1 > index:
                    # 保存最后一个空白之前的部分。
                    pieces.append(text[index:end - 1])

                # 下一轮从保留的空白开始。
                index = end - 1

            # 不需要保留时保存整个空白片段。
            else:
                # 添加完整空白。
                pieces.append(text[index:end])

                # 更新扫描位置。
                index = end

            # 空白处理完成。
            continue

        # 少见控制字符等未命中前述规则时，单独保存以保证扫描可以继续。
        pieces.append(text[index])

        # 向后移动一个字符。
        index += 1

    # 返回当前未隔离片段的第三阶段切分结果。
    return pieces


# 这个函数严格按 tokenizer.json 的顺序组合 Step-3.7 三阶段 Split。
def split_step37_bytelevel_bpe(text):
    # 第一阶段先隔离每 1～3 个连续数字。
    digit_segments = isolate_step37_digits(text)

    # 第二阶段在剩余内容中隔离连续 CJK 字符。
    staged_segments = isolate_step37_cjk(digit_segments)

    # pieces 保存最终结果。
    pieces = []

    # 第三阶段只处理尚未隔离的片段。
    for segment, is_isolated in staged_segments:
        # 数字或 CJK 隔离片段原样加入结果。
        if is_isolated:
            # append() 保持该片段边界不变。
            pieces.append(segment)

        # 普通片段继续执行第三阶段正则等价扫描。
        else:
            # extend() 追加第三阶段可能产生的多个片段。
            pieces.extend(split_step37_final_segment(segment))

    # 返回全部三阶段预分词结果。
    return pieces


# 这个函数按所选模式，把原文切成 BPE 不可跨越的若干片段。
def split_for_bytelevel_bpe(text, mode):
    # Qwen3.5 的数字按单字符分组，并把 Unicode Mark 视作文字。
    if mode == "qwen3.5":
        # 调用现代规则，数字组大小设为 1。
        return split_modern_bytelevel_bpe(text, digit_group_size=1, include_marks=True)

    # GLM-5 的数字按 1～3 个字符分组，不额外包含 Unicode Mark。
    if mode == "glm5":
        # 调用现代规则，数字组大小设为 3。
        return split_modern_bytelevel_bpe(text, digit_group_size=3, include_marks=False)

    # Step-3.7 使用它自己的多阶段预分词规则。
    if mode == "step3.7":
        # 调用 Step-3.7 专用实现。
        return split_step37_bytelevel_bpe(text)

    # 除了明确支持的模式之外，不接受未知配置。
    if mode != "gpt2":
        # 抛出明确错误，防止悄悄套用错误的预分词规则。
        raise ValueError(f"不支持的预分词模式：{mode}")

    # pieces 用来按顺序保存预分词得到的字符串片段。
    pieces = []

    # index 表示当前扫描到原文的哪个字符位置。
    index = 0

    # 这些英文缩写后缀在 GPT-2 规则中会优先成为独立片段。
    contractions = ("'s", "'t", "'re", "'ve", "'m", "'ll", "'d")

    # while 会一直执行，直到 index 到达字符串末尾。
    while index < len(text):
        # matched_contraction 先设为 None，表示尚未匹配到英文缩写。
        matched_contraction = None

        # 逐个检查当前位置是否以某个英文缩写后缀开头。
        for contraction in contractions:
            # startswith(contraction, index) 从指定位置开始比较字符串。
            if text.startswith(contraction, index):
                # 保存匹配到的缩写，供后面的分支使用。
                matched_contraction = contraction

                # break 立即结束当前 for 循环，不再检查其他缩写。
                break

        # 如果确实匹配到了缩写，就把它作为独立片段。
        if matched_contraction is not None:
            # append() 把缩写添加到 pieces 列表末尾。
            pieces.append(matched_contraction)

            # index 向后移动缩写的字符数量。
            index += len(matched_contraction)

            # continue 直接开始下一轮 while 循环。
            continue

        # ByteLevel 允许一个普通空格跟在后面的文字、数字或标点片段前面。
        if text[index] == " " and index + 1 < len(text) and not text[index + 1].isspace():
            # 获取空格后第一个字符的类别。
            kind = get_character_kind(text[index + 1])

            # end 从空格后第二个字符的位置开始寻找本片段的结尾。
            end = index + 2

            # 相同类别的连续字符会被归入同一个预分词片段。
            while end < len(text) and get_character_kind(text[end]) == kind:
                # end 每次向后移动一个字符。
                end += 1

            # 切片 text[index:end] 包含开头空格和后面的同类字符。
            pieces.append(text[index:end])

            # 下一轮从当前片段结束的位置继续扫描。
            index = end

            # 当前片段已经处理完成，直接开始下一轮。
            continue

        # 获取当前位置字符的类别。
        kind = get_character_kind(text[index])

        # 如果当前位置是连续空白，需要特殊处理，让最后一个普通空格可以附着到后面的词。
        if kind == "space":
            # end 从当前空白字符的下一个位置开始。
            end = index + 1

            # 找到这一整段连续空白的末尾。
            while end < len(text) and text[end].isspace():
                # 每发现一个连续空白，end 就向后移动一位。
                end += 1

            # 若空白后仍有文本且空白串以普通空格结尾，就把最后一个空格留给下一片段。
            if end < len(text) and text[end - 1] == " ":
                # 只有最后一个空格之前确实还有内容时，才保存前面的空白片段。
                if end - 1 > index:
                    # 保存除最后一个普通空格之外的连续空白。
                    pieces.append(text[index:end - 1])

                # 下一轮从被保留的最后一个普通空格开始。
                index = end - 1

            # 空白位于文本末尾或不以普通空格结尾时，整段保存。
            else:
                # 保存完整连续空白片段。
                pieces.append(text[index:end])

                # 下一轮从空白片段结束处继续。
                index = end

            # 空白分支处理完成，开始下一轮循环。
            continue

        # 普通文字、数字或标点从下一个字符开始寻找同类片段的末尾。
        end = index + 1

        # 连续相同类别的字符会被放进同一个片段。
        while end < len(text) and get_character_kind(text[end]) == kind:
            # end 向后移动，直到类别变化或到达文本末尾。
            end += 1

        # 保存当前连续片段。
        pieces.append(text[index:end])

        # 更新 index，继续处理剩余文字。
        index = end

    # 返回按原文顺序排列的全部预分词片段。
    return pieces


# 这个函数对一个预分词片段执行 BPE：不断选择优先级最高的相邻 token 进行合并。
def merge_bpe_piece(piece, vocab, merge_ranks, ignore_merges):
    # 先把整个原文片段转换成 ByteLevel 内部字符串。
    bytelevel_piece = text_to_bytelevel(piece)

    # ignore_merges 启用且完整片段已在词表中时，直接使用一个完整 token。
    if ignore_merges and bytelevel_piece in vocab:
        # 返回只包含完整词表 token 的列表。
        return [bytelevel_piece]

    # 普通 BPE 从最小字节 token 开始逐步执行 merge。
    tokens = list(bytelevel_piece)

    # token 数量小于 2 时没有相邻项可合并，因此 while 条件会直接结束。
    while len(tokens) >= 2:
        # best_pair 保存当前轮找到的最高优先级相邻 token 对。
        best_pair = None

        # best_rank 初始为 None，表示还没找到词表支持的 merge 规则。
        best_rank = None

        # range(len(tokens) - 1) 会遍历每一组相邻 token 的左侧下标。
        for token_index in range(len(tokens) - 1):
            # 用两个相邻 token 组成元组，与 merge_ranks 的键格式保持一致。
            pair = (tokens[token_index], tokens[token_index + 1])

            # get() 查找这对 token 的合并优先级；不存在时返回 None。
            rank = merge_ranks.get(pair)

            # 只有规则存在，并且比当前最好规则优先级更高时，才更新 best_pair。
            if rank is not None and (best_rank is None or rank < best_rank):
                # 保存当前更优的相邻 token 对。
                best_pair = pair

                # 保存它的优先级数字。
                best_rank = rank

        # 一轮扫描后仍没找到规则，说明当前 token 序列已经无法继续合并。
        if best_pair is None:
            # break 结束整个 while 循环。
            break

        # merged_tokens 用来保存本轮合并后的新 token 序列。
        merged_tokens = []

        # token_index 再次从序列开头扫描，把所有 best_pair 合并起来。
        token_index = 0

        # 只要还有 token 未处理，就继续构造新序列。
        while token_index < len(tokens):
            # 确保右侧还有 token，并判断当前相邻两项是否等于 best_pair。
            if token_index + 1 < len(tokens) and (
                # 这里构造的二元组与 best_pair 直接比较。
                tokens[token_index], tokens[token_index + 1]
            ) == best_pair:
                # 字符串 `+` 会把两个相邻 token 拼成一个更大的 token。
                merged_tokens.append(tokens[token_index] + tokens[token_index + 1])

                # 已经消费两个 token，所以索引一次向后移动 2。
                token_index += 2

            # 当前位置不是 best_pair 时，原样保留当前 token。
            else:
                # 把未合并的 token 添加到新序列。
                merged_tokens.append(tokens[token_index])

                # 只消费了一个 token，所以索引向后移动 1。
                token_index += 1

        # 用本轮结果替换旧序列，下一轮可以继续执行更大的合并。
        tokens = merged_tokens

    # 返回这个预分词片段最终得到的全部 BPE token。
    return tokens


# 这个函数组合“预分词”和“逐片段 BPE”，得到整段文字的完整 token 序列。
def encode_all_bpe_tokens(text, vocab, merge_ranks, pretokenizer_mode, ignore_merges):
    # all_tokens 用来保存所有片段产生的最终 BPE token。
    all_tokens = []

    # 根据当前 tokenizer 的模式执行预分词，再逐个处理文字片段。
    for piece in split_for_bytelevel_bpe(text, pretokenizer_mode):
        # extend() 追加当前片段按对应 BPE 选项计算出的多个 token。
        all_tokens.extend(merge_bpe_piece(piece, vocab, merge_ranks, ignore_merges))

    # 返回整段文字的全部 BPE token。
    return all_tokens


# 这个函数负责打印“普通文本 → UTF-8 → ByteLevel → 全部 BPE Token ID”的示例。
def print_text_example(
    # 当前词表名称，用于打印提示。
    tokenizer_name,
    # 用户在 main() 中设置的原始文本。
    text,
    # 当前 tokenizer 的词表。
    vocab,
    # 当前 tokenizer 的 merge 优先级。
    merge_ranks,
    # 当前 tokenizer 的预分词模式。
    pretokenizer_mode,
    # 当前 tokenizer 的 normalizer 和 ignore_merges 选项。
    tokenizer_options,
):
    # 按 tokenizer.json 的 normalizer 配置得到真正进入预分词的文本。
    normalized_text = normalize_input_text(text, tokenizer_options["normalizer_type"])

    # 把输入字符串编码成 UTF-8 字节，例如“你”会得到 e4 bd a0。
    utf8_bytes = normalized_text.encode("utf-8")

    # 调用自定义函数，得到 tokenizer.json 中类似 `ä½ł` 的内部表示。
    bytelevel_value = text_to_bytelevel(normalized_text)

    # 按当前 tokenizer 的预分词与 merge 优先级计算全部 BPE token。
    bpe_tokens = encode_all_bpe_tokens(
        # 使用规范化后的文本。
        normalized_text,
        # 传入当前词表，供 ignore_merges 查询完整片段。
        vocab,
        # 传入 merge 优先级。
        merge_ranks,
        # 传入预分词模式。
        pretokenizer_mode,
        # 传入是否忽略 merge 的配置。
        tokenizer_options["ignore_merges"],
    )

    # 逐个从词表查询每个 BPE token 对应的整数 ID。
    token_ids = [vocab[token] for token in bpe_tokens]

    # 把全部 token 还原为字节并连接，随后按 UTF-8 解码，验证完整序列能恢复原文。
    decoded_text = b"".join(bytelevel_to_bytes(token) for token in bpe_tokens).decode("utf-8")

    # 先输出当前选择的 tokenizer，避免切换后误读结果。
    print(f"Tokenizer        : {tokenizer_name}")

    # print() 把字符串输出到 VS Code 终端或 Code Runner 输出窗口。
    print("=== 文本 -> ByteLevel ===")

    # f-string 允许把变量 text 直接插入花括号所在位置。
    print(f"原文             : {text}")

    # normalizer 改变原文时额外打印实际参与分词的规范化文本。
    if normalized_text != text:
        # 这能解释为什么某些组合字符的 Token ID 与未规范化字节不同。
        print(f"规范化后         : {normalized_text}")

    # bytes.hex(' ') 把字节转换成用空格分隔的十六进制形式。
    print(f"UTF-8 字节       : {utf8_bytes.hex(' ')}")

    # `!r` 使用 repr() 风格显示字符串，因此引号、换行和特殊字符会更清楚。
    print(f"ByteLevel 内部值 : {bytelevel_value!r}")

    # 输出 BPE 最终产生的 token 数量。
    print(f"Token 数量       : {len(bpe_tokens)}")

    # 输出用户最关心的全部整数 Token ID。
    print(f"全部 Token IDs   : {token_ids}")

    # 输出逐 token 明细的标题。
    print("逐 Token 明细    :")

    # zip() 把 token 和 ID 一一配对；enumerate() 再给每一对加上从 0 开始的序号。
    for index, (token, token_id) in enumerate(zip(bpe_tokens, token_ids)):
        # 尝试单独解码当前 token，is_complete 表示它是否包含完整 UTF-8 字符。
        token_text, _, is_complete = bytelevel_to_text(token)

        # 单个 token 字节不完整时，用说明文字代替容易误解的替换字符。
        if not is_complete:
            # 这个提示意味着需要和相邻 token 的字节拼接后再解码。
            token_text = "<UTF-8 字节片段>"

        # :>2 让序号至少占两位并右对齐，:>4 让 Token ID 至少占四位。
        print(f"  [{index:>2}] ID={token_id:>4}  内部={token!r}  文本={token_text!r}")

    # 输出经过 ByteLevel 反向映射和 UTF-8 解码后的文本。
    print(f"反向解码         : {decoded_text}")

    # 比较整段解码结果与原文是否完全一致。
    print(f"往返一致         : {decoded_text == normalized_text}")


# 这个函数负责打印“Token ID → ByteLevel → UTF-8 文本”的反向示例。
def print_token_example(token_id, id_to_token):
    # `not in` 判断用户输入的 Token ID 是否不存在于反向词表中。
    if token_id not in id_to_token:
        # 对不存在的 ID 抛出明确错误，避免后面出现难理解的 KeyError。
        raise ValueError(f"Token ID {token_id} 不在当前词表中")

    # 使用方括号从字典中按 Token ID 取出 ByteLevel 内部 token。
    raw_token = id_to_token[token_id]

    # 把内部 token 解码，同时取得原始字节和“是否为完整 UTF-8”的状态。
    decoded_text, raw_bytes, is_complete = bytelevel_to_text(raw_token)

    # 输出本次演示的标题。
    print("=== Token ID -> ByteLevel -> 文本 ===")

    # 输出用户查询的 Token ID。
    print(f"Token ID         : {token_id}")

    # 用 repr 风格输出 ByteLevel 内部表示。
    print(f"ByteLevel 内部值 : {raw_token!r}")

    # 输出 token 实际包含的 UTF-8 字节。
    print(f"原始字节         : {raw_bytes.hex(' ')}")

    # 输出这些字节尽可能解码得到的文字。
    print(f"解码结果         : {decoded_text}")

    # `not` 会把布尔值取反；这里表示 token 只保存了一部分 UTF-8 字节。
    if not is_complete:
        # 提醒用户：单个 token 解码不完整并不代表词表损坏，需要和相邻 token 一起解码。
        print("说明             : 该 token 只包含部分 UTF-8 字节，需要与相邻 token 合并解码")


# 这个函数解析用分号分隔的多个 tokenizer 名称，并保持用户填写的顺序。
def parse_tokenizer_names(value):
    # replace() 把中文分号统一替换成英文分号，避免输入法差异导致失败。
    normalized_value = value.replace("；", ";")

    # names 用来保存清理后的名称，并用于去重。
    names = []

    # split(";") 按分号把一个字符串拆成多个候选名称。
    for raw_name in normalized_value.split(";"):
        # strip() 删除名称两侧可能误输入的空格和换行。
        name = raw_name.strip()

        # 空名称不加入列表，例如末尾多写一个分号不会报错。
        if not name:
            # continue 直接检查下一个候选名称。
            continue

        # 同一个名称重复填写时只保留第一次出现的位置。
        if name not in names:
            # append() 把有效名称加入结果列表。
            names.append(name)

    # 一个有效名称都没有时，无法继续选择词表。
    if not names:
        # 抛出明确错误，提示用户至少填写一个名称。
        raise ValueError("TOKENIZER_NAME 至少需要填写一个词表名称")

    # 找出所有不在 TOKENIZER_FILES 中的名称。
    unsupported_names = [name for name in names if name not in TOKENIZER_FILES]

    # 存在未知名称时一次性列出全部错误项。
    if unsupported_names:
        # join() 把未知名称连接成易读字符串。
        unsupported_text = ", ".join(unsupported_names)

        # join() 同时生成当前脚本支持的名称列表。
        supported_text = ", ".join(TOKENIZER_FILES)

        # 在加载任何大 JSON 之前先结束，避免只输出一部分结果。
        raise ValueError(f"未知 tokenizer：{unsupported_text}；可选：{supported_text}")

    # 返回顺序稳定且没有重复项的名称列表。
    return names


# main() 是脚本的主流程入口，把前面定义的小函数按顺序组织起来。
def main():
    # ==================== 只需要修改下面三行 ====================

    # 用英文或中文分号分隔多个名称；脚本会按填写顺序输出所有词表结果。
    TOKENIZER_NAME = "minimind;minimind_learn_1w;minimind_learn_full;qwen3.5;glm5;step3.7;hy-mt2"

    # 想查看哪段文字，就直接修改引号里的内容，例如 TEXT = "人工智能"。
    TEXT = "天空是蓝色的，草地是绿色的。"

    # 保持 None 表示转换上面的 TEXT；改成 1968 这样的整数则表示反向查询 Token ID。
    TOKEN_ID = None

    # ==================== 其他代码不需要修改 ====================

    # 某些旧版或特殊输出流没有 reconfigure，所以先用 hasattr() 检查方法是否存在。
    if hasattr(sys.stdout, "reconfigure"):
        # 强制标准输出使用 UTF-8；backslashreplace 避免极端字符导致终端编码报错。
        sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")

    # 把分号字符串解析成顺序稳定的 tokenizer 名称列表。
    tokenizer_names = parse_tokenizer_names(TOKENIZER_NAME)

    # enumerate() 同时提供从 0 开始的序号和当前 tokenizer 名称。
    for tokenizer_index, tokenizer_name in enumerate(tokenizer_names):
        # 第二个及后续词表输出前打印分隔线，避免结果粘在一起。
        if tokenizer_index > 0:
            # 先输出空行和醒目的横线。
            print("\n" + "=" * 100 + "\n")

        # 按已经校验过的名称取得 tokenizer.json 路径。
        tokenizer_json = TOKENIZER_FILES[tokenizer_name]

        # 载入当前词表、merge 优先级和其他编码选项。
        vocab, id_to_token, merge_ranks, tokenizer_options = load_vocab(tokenizer_json)

        # 根据当前词表名称取得相匹配的预分词模式。
        pretokenizer_mode = PRETOKENIZER_MODES[tokenizer_name]

        # TOKEN_ID 被设置为整数时，对每个词表分别反向查询同一个 ID。
        if TOKEN_ID is not None:
            # 先打印当前词表名称，否则相同 ID 的不同含义容易混淆。
            print(f"Tokenizer        : {tokenizer_name}")

            # 执行当前词表的 Token ID 反查。
            print_token_example(TOKEN_ID, id_to_token)

        # TOKEN_ID 保持 None 时，对每个词表分别编码同一段 TEXT。
        else:
            # 执行完整 ByteLevel + BPE，并打印当前词表的全部 Token ID。
            print_text_example(
                # 打印当前 tokenizer 名称。
                tokenizer_name,
                # 所有词表使用同一段测试文字，便于直接比较。
                TEXT,
                # 传入当前词表。
                vocab,
                # 传入当前 BPE merge 优先级。
                merge_ranks,
                # 传入匹配的预分词模式。
                pretokenizer_mode,
                # 传入 normalizer 与 ignore_merges 选项。
                tokenizer_options,
            )


# Python 直接执行此文件时 __name__ 等于 "__main__"；被其他文件 import 时则不会执行下面代码。
if __name__ == "__main__":
    # 顶层 try 用来把常见错误转换成更友好的中文提示。
    try:
        # 调用主函数，正式开始执行脚本。
        main()

    # 捕获文件读取、参数值和 JSON 格式相关错误，并把异常对象命名为 exc。
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        # file=sys.stderr 表示把错误写到标准错误流，而不是普通输出流。
        print(f"错误：{exc}", file=sys.stderr)

        # SystemExit(1) 用非零退出码告诉系统“运行失败”；from exc 保留原始错误链。
        raise SystemExit(1) from exc
