from py_vncorenlp import VnCoreNLP
import unicodedata
from dataclasses import dataclass

# frozen=True: Không cho phép sửa các thuộc tính sau khi khởi tạo.

@dataclass(frozen=True) # ko bắt buộc dùng cái này
class SegmentWord:
    index: int
    value: str
    start: int
    end: int

@dataclass(frozen=True) # ko bắt buộc dùng cái này
class SegmentText:
    original_text: str
    segmented_text: str
    list_segmented_word: list[SegmentWord]


class VnCoreNLPCustom:

    _shared_model = None

    def __init__(self):
        # self.vncorenlp = VnCoreNLP(annotators=["wseg"], save_dir="D:/vncorenlp")
        # trên kaggle thì ko có ổ D
        if VnCoreNLPCustom._shared_model is None:
            VnCoreNLPCustom._shared_model = VnCoreNLP(annotators=["wseg"], save_dir="D:/vncorenlp")

        self.vncorenlp = VnCoreNLPCustom._shared_model


    def segment(self, natural_text: str) -> SegmentText:
        # đầu vào là 1 text
        # đầu ra là 1 list được phân đoạn, 1 phần tử là 1 từ được vncorenlp
        # mỗi từ đó index start và end
        # lưu luôn số lương phần tử

        # 1. trước tiên cần chuẩn xóa dấu cách, ví dụ "hãy bật    nhà bếp"
        natural_text = natural_text.split() # ý tưởng là tách ra từng từ rồi lại ghép lại bằng cách thêm " "
        natural_text = " ".join(natural_text)
        natural_text =  unicodedata.normalize('NFC', natural_text)

        #2. do vncorenlp có kiểu "Bật đèn, tắt quạt" => "Bật đèn , tắt quạt" nên ta xử lý như sau
        segmented_text = " ".join(self.vncorenlp.word_segment(natural_text)) # thu được "Bật    đèn , tắt_quạt" (vncorenlp) cũng chưa chắc trả về đúng khoảng trắng
        # nên an toàn thì 
        segmented_text = " ".join(segmented_text.split())
        
        # chỉnh lại bằng replace là được 
        original_text = segmented_text.replace("_", " ")

        # lấy ra list
        segmented_words = segmented_text.split()

        # tính start, end của mỗi word: ví dụ thu được [Bật, đèn, tắt_quạt]
        list_segmented_word: list[SegmentWord] = []
        x = 0
        for index, w in enumerate(segmented_words):

            end = x + len(w)
            list_segmented_word.append(SegmentWord(index=index, value=w, start=x, end=end))

            x=end+1

        return SegmentText(
            original_text=original_text,
            segmented_text=segmented_text,
            list_segmented_word=list_segmented_word
        )

