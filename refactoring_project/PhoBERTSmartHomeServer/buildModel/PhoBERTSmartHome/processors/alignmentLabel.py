from pathlib import Path
import json
import unicodedata

from .phobertTokenizerCustom import TokenizedText


class alignmentLabel:

    def __init__(self):
        LABEL_PATH = Path(__file__).resolve().parents[2]/"configLabel"/"label_maps.json"

        with open(file=LABEL_PATH, mode="r", encoding="utf-8") as f:
            self.label_maps = json.load(f)


    # Ý TƯỞNG THUẬT TOÁN ALIGNMENT
    # INPUT:
    # 1. raw_text: Văn bản ban đầu trong Dataset JSONL.
    # 2. x: Đối tượng TokenizedText chứa thông tin sau khi phân đoạn
    #    từ và tokenize.
    # 3. Danh sách Entity, mỗi Entity chứa type, text, start, end.
    #
    # VÍ DỤ:
    # raw_text      = "bật đèn, tắt quạt"
    # original_text = "bật đèn , tắt quạt"
    #
    # VẤN ĐỀ:
    # Offset của Entity trong Dataset được tính theo raw_text.
    # Offset của SegmentWord được tính theo original_text.
    # Hai văn bản có thể khác nhau về khoảng trắng.
    #
    # GIẢI PHÁP:
    #
    # B1. Chuẩn hóa NFC và loại bỏ khoảng trắng của hai văn bản.
    #     raw_text      => "bậtđèn,tắtquạt"
    #     original_text => "bậtđèn,tắtquạt"
    #
    # B2. Tính lại start, end của từng Word trong hệ tọa độ mới.
    #
    # B3. Tính lại start, end của từng Entity trong hệ tọa độ mới.
    #
    # B4. So sánh vị trí Entity với vị trí các Word để lấy Word ID.
    #
    # B5. Gán nhãn BIO cho từng Word.
    #
    # B6. Ánh xạ nhãn Word sang nhãn Subword thông qua word_ids.
    #
    # LƯU Ý:
    # Chỉ loại bỏ khoảng trắng để đối chiếu vị trí.
    # Không thay đổi dữ liệu đầu vào thực tế của Model.

    # 1. Chuẩn hóa văn bản phục vụ việc đối chiếu vị trí
    def normalizeText(self, text: str):
        text = unicodedata.normalize("NFC", text)

        # Loại bỏ toàn bộ khoảng trắng
        text = "".join(text.split())
        return text


    # 2. Tính vị trí của từng Word trong hệ tọa độ không có khoảng trắng
    def getWordPositions(self, x: TokenizedText, raw_text: str):

        # Lấy văn bản được tái tạo sau khi phân đoạn từ
        original_text = x.segmentedText.original_text

        # Kiểm tra hai văn bản sau khi loại bỏ khoảng trắng
        if self.normalizeText(raw_text) != self.normalizeText(original_text):
            raise ValueError(f"Văn bản trước và sau phân đoạn không khớp: {raw_text} - {original_text}")

        words = x.segmentedText.list_segmented_word

        word_positions = []
        pos = 0

        for word in words:

            # Ví dụ: "phòng_khách" => "phòng khách" => "phòngkhách"
            value = word.value.replace("_", " ")
            value = self.normalizeText(value)

            start = pos
            end = start + len(value)

            word_positions.append({
                "index": word.index,
                "start": start,
                "end": end
            })

            # Vị trí bắt đầu của Word tiếp theo
            pos = end

        return word_positions


    # 3. Tìm danh sách Word ID thuộc một Entity
    def getEntityWordIndices(self, raw_text: str, entity: dict, word_positions: list[dict]):

        # B1. Lấy vị trí Entity trong văn bản ban đầu
        start = entity["start"]
        end = entity["end"]

        # Kiểm tra tính hợp lệ của offset
        if not (0 <= start < end <= len(raw_text)):
            raise ValueError(f"Offset Entity không hợp lệ: {entity}")

        if raw_text[start:end] != entity["text"]:
            raise ValueError(f"Nội dung Entity không khớp offset: {entity}")

        # B2. Chuyển vị trí Entity sang hệ tọa độ không có khoảng trắng
        new_start = len(self.normalizeText(raw_text[:start]))
        new_end = len(self.normalizeText(raw_text[:end]))

        # Kiểm tra nội dung Entity sau khi chuyển hệ tọa độ
        normalized_text = self.normalizeText(raw_text)

        if normalized_text[new_start:new_end] != self.normalizeText(entity["text"]):
            raise ValueError(f"Không thể ánh xạ offset Entity: {entity}")

        # B3. Tìm các Word nằm trong khoảng vị trí của Entity
        indices = []

        for word in word_positions:

            # Kiểm tra Word có giao với Entity hay không
            if word["start"] < new_end and word["end"] > new_start:

                # Nếu Entity chỉ chứa một phần của Word thì báo lỗi
                if word["start"] < new_start or word["end"] > new_end:
                    raise ValueError(f"Entity cắt ngang Word: {entity} - {raw_text}")

                indices.append(word["index"])

        # B4. Kiểm tra có tìm được Word hay không
        if len(indices) == 0:
            raise ValueError(f"Không tìm được Word của Entity: {entity}")

        # Kiểm tra vị trí bắt đầu và kết thúc có khớp hoàn toàn không
        if word_positions[indices[0]]["start"] != new_start or word_positions[indices[-1]]["end"] != new_end:
            raise ValueError(f"Biên Entity không khớp Word: {entity}")

        return indices


    # 4. Ánh xạ nhãn Word sang nhãn Subword
    #
    # Ví dụ:
    # word_labels = [0, 1, 1, 2, 0]
    # word_ids    = [None, 0, 1, 2, 2, 2, 3, 4, None]
    #
    # Kết quả:
    # [-100, 0, 1, 1, -100, -100, 2, 0, -100]
    #
    # Chỉ gán nhãn cho Subword đầu tiên của mỗi Word.
    # Các Special Token và Subword còn lại được gán -100.
    def alignmentSubword(self, word_ids: list[int | None], word_labels: list[int]):

        result = []
        seen = set()

        for word_id in word_ids:

            if word_id is None or word_id in seen:
                result.append(-100)
            else:
                result.append(word_labels[word_id])
                seen.add(word_id)

        return result


    # 5. ALIGNMENT TAG
    #
    # Ví dụ:
    # raw_text = "bật đèn rồi tắt đèn"
    #
    # tags = [
    #     {"type": "TAG", "text": "đèn", "start": 4, "end": 7},
    #     {"type": "TAG", "text": "đèn", "start": 16, "end": 19}
    # ]
    #
    # words = ["bật", "đèn", "rồi", "tắt", "đèn"]
    #
    # Tag thứ nhất có Word ID = [1]
    # Tag thứ hai có Word ID = [4]
    #
    # word_labels = [0, 1, 0, 0, 1]
    def alignmentTag(self, x: TokenizedText, raw_text: str, tags: list[dict]):

        # B1. Xác định vị trí của từng Word
        word_positions = self.getWordPositions(x, raw_text)

        # B2. Khởi tạo nhãn O cho toàn bộ Word
        words = x.segmentedText.list_segmented_word
        word_labels = [0]*len(words)

        tag2id = self.label_maps["tag2id"]

        # B3. Duyệt từng Tag trong danh sách Entity
        for tag in tags:

            # Tìm danh sách Word ID thuộc Tag
            indices = self.getEntityWordIndices(raw_text, tag, word_positions)

            # B4. Gán nhãn BIO cho từng Word
            for i in range(len(indices)):

                index = indices[i]

                # Kiểm tra hai Tag có chồng lấn vị trí không
                if word_labels[index] != 0:
                    raise ValueError(f"Tag bị chồng lấn: {tag} - {raw_text}")

                if i == 0:
                    word_labels[index] = tag2id["B-TAG"]
                else:
                    word_labels[index] = tag2id["I-TAG"]

        # B5. Chuyển nhãn Word sang nhãn Subword
        return self.alignmentSubword(x.word_ids, word_labels)


    # 6. ALIGNMENT SCHEDULE
    #
    # Ví dụ:
    # raw_text = "20 phút nữa bật đèn trong 20 phút"
    #
    # Có hai Entity cùng nội dung "20 phút" nhưng khác vị trí:
    #
    # Entity đầu: SCHEDULED_DELAY
    # Entity sau: DURATION
    #
    # Nhờ sử dụng start, end nên không bị nhầm lẫn giữa hai Entity.
    def alignmentSchedule(self, x: TokenizedText, raw_text: str, schedule: list[dict]):

        # B1. Xác định vị trí của từng Word
        word_positions = self.getWordPositions(x, raw_text)

        # B2. Khởi tạo nhãn O cho toàn bộ Word
        words = x.segmentedText.list_segmented_word
        word_labels = [0]*len(words)

        time2id = self.label_maps["time2id"]

        # B3. Duyệt từng Schedule Entity
        for entity in schedule:

            schedule_type = entity["type"]

            # Tìm danh sách Word ID thuộc Schedule
            indices = self.getEntityWordIndices(raw_text, entity, word_positions)

            # B4. Gán nhãn BIO theo từng loại Schedule
            for i in range(len(indices)):

                index = indices[i]

                # Kiểm tra Schedule có bị chồng lấn vị trí không
                if word_labels[index] != 0:
                    raise ValueError(f"Schedule bị chồng lấn: {entity} - {raw_text}")

                if i == 0:
                    word_labels[index] = time2id[f"B-{schedule_type}"]
                else:
                    word_labels[index] = time2id[f"I-{schedule_type}"]

        # B5. Chuyển nhãn Word sang nhãn Subword
        return self.alignmentSubword(x.word_ids, word_labels)