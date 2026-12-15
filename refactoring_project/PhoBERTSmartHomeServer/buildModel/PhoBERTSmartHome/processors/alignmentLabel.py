from pathlib import Path
import json

            
from .phobertTokenizerCustom import TokenizedText

class alignmentLabel:
    def __init__(self):
        LABEL_PATH = Path(__file__).resolve().parents[1]/'configLabel'/'label_maps.json'
        with open(file=LABEL_PATH, mode="r",encoding="utf-8") as f:
            self.label_maps = json.load(f)

    # input đã có 
    # "text": "Bật đèn phòng khách sạn sau 10 phút" 
    # còn có segmented rồi : "Bật đèn phòng_khách sạn sau 10 phút" 
    #                      :  0   1      2        3    4  5     6
    # còn có subword rồi  :s, Bật, đèn, phòng_@@, kh, ách, sạn sau, 10, phút, /s
    #                      -   0   1     2       2    2    3    4    5    6  -
    # "tags": ["đèn", "phòng khách sạn"],
    # <Thuật toán>
    # tiến hành, từ tags => [1, (2, 3)]
    # =>                  [0,  0,  1,    1,    -100,-100,  2,   0,   0,   0,   0]

    # ý tưởng thuật toán là ghép từng từ vào để thu được "phòng khách sạn"
    def alignmentTag(self, x: TokenizedText, tags: list[str]):
        # B1. Từ tags tìm được index word
        words = x.segmentedText.list_segmented_word
        tags_index_word = []

        for tag in tags:
            for i in range(len(words)):

                text = ""
                indices = []

                for j in range(i, len(words)):

                    text = (text + " " + words[j].value.replace("_", " ")).strip()
                    indices.append(words[j].index)

                    if text == tag:
                        tags_index_word.append(indices)
                        break

                    if not tag.startswith(text):
                        break

                if text == tag:
                    break

        # tags_index_word [[1], [2, 3]]
        # B2. Gán nhãn cho từng word
        word_labels = [0] * len(words)

        for indices in tags_index_word:

            for i in range(len(indices)):

                if i == 0:
                    word_labels[indices[i]] = 1  # B-TAG
                else:
                    word_labels[indices[i]] = 2  # I-TAG
        return word_labels


    def alignmentSchedule(self, x: TokenizedText, schedule: dict):

        # B1. Từ schedule tìm được index word
        words = x.segmentedText.list_segmented_word
        schedule_index_word = {}

        for schedule_type, schedule_value in schedule.items():

            for i in range(len(words)):

                text = ""
                indices = []

                for j in range(i, len(words)):

                    text = (text + " " + words[j].value.replace("_", " ")).strip()
                    indices.append(words[j].index)

                    if text == schedule_value:
                        schedule_index_word[schedule_type] = indices
                        break

                    if not schedule_value.startswith(text):
                        break

                if text == schedule_value:
                    break

        # B2. Gán nhãn BIO cho từng word
        word_labels = [0] * len(words)
        time2id = self.label_maps["time2id"]

        for schedule_type, indices in schedule_index_word.items():

            for i in range(len(indices)):

                if i == 0:
                    word_labels[indices[i]] = time2id[f"B-{schedule_type}"]
                else:
                    word_labels[indices[i]] = time2id[f"I-{schedule_type}"]

        return word_labels