# @dataclass(frozen=True) # ko bắt buộc dùng cái này
# class SegmentWord:
#     index: int
#     value: str
#     start: int
#     end: int

# @dataclass(frozen=True) # ko bắt buộc dùng cái này
# class SegmentText:
#     original_text: str
#     segmented_text: str
#     list_segmented_word: list[SegmentWord]
from .vncorenlpCustom import SegmentText
from transformers import AutoTokenizer
from dataclasses import dataclass

# output cần chứa tất cả thông tin của các bước trước luôn
# 
@dataclass(frozen=True)
class TokenizedText: 
    segmentedText: SegmentText
    word_ids: list[int|None] # id của word cha, ví dụ cha là [0,1,2,3,4] thì con là [0,1,2,2,3,3,3,4]

    tokens: list[str]
    input_ids: list[int]
    attention_mask: list[int]
    


class PhoBERTTokenizerCustom:
    def __init__(self):
        self.tokenizer = AutoTokenizer.from_pretrained("vinai/phobert-base-v2", local_files_only=True)

    def tokenize(self, x: SegmentText) -> TokenizedText:
        # giới hạn 256 token thôi

        # để lấy được word_id thì dùng for,  duyệt từng từ trong danh sách segmented word, rồi tokenize nó, rồi lấy được các subword thế là xong

        # 1. Khởi tạo danh sách với Special Token <s>
        tokens = [self.tokenizer.bos_token]
        word_ids: list[int | None] = [None]

        # 2. tính token và word_ids
        for segmented_word_object in x.list_segmented_word:

            # 1. tokenize từng word      => thu được các token của word đó
            subWord_i = self.tokenizer.tokenize(segmented_word_object.value)

            # 2 cập nhật tokens, word_ids
            tokens.extend(subWord_i)
            word_ids.extend([segmented_word_object.index]*len(subWord_i))

        # cuối cùng thêm </s>
        tokens.append(self.tokenizer.eos_token)
        word_ids.append(None)

        # 3. Chuyển Token thành ID
        input_ids = self.tokenizer.convert_tokens_to_ids(tokens)

        # 4. Tạo attention_mask
        attention_mask = [1] * len(input_ids)

        if len(input_ids) > 256:
            raise ValueError("Câu lệnh vượt quá giới hạn 256 token")

        return TokenizedText(
            segmentedText=x,
            word_ids=word_ids,
            tokens=tokens,
            input_ids=input_ids,
            attention_mask=attention_mask
        )

# a = [0, 1]
# b = [2, 2, 2]

# a.extend(b)

# print(a)  # [0, 1, 2, 2, 2]
