# {
#     "text": "Bật đèn phòng khách sau 10 phút",
#     "intent": "TURN_ON",
#     "tags": ["đèn", "phòng khách"],
#     "time": {
#         "SCHEDULED_DELAY": "10 phút"
#     }
# }

# cần xây dựng 1 class, mà khi gọi class[i] thì nó trả về thông tin mẫu dữ liệu tở index i
# và đã qua các bước biến đổi
# nó ở dạng tensor của
# Trường	        Kiểu dữ liệu	Kích thước
# input_ids	        Tensor	            [L]
# attention_mask	Tensor	            [L]
# intent_label	    Tensor	            Scalar
# tag_labels	    Tensor	            [L]
# time_labels	    Tensor	            [L]
import torch
from torch.utils.data import Dataset
import json
from pathlib import Path
from tqdm.auto import tqdm
from ..PhoBERTSmartHome.processors.vncorenlpCustom import VnCoreNLPCustom
from ..PhoBERTSmartHome.processors.phobertTokenizerCustom import PhoBERTTokenizerCustom
from ..PhoBERTSmartHome.processors.alignmentLabel import alignmentLabel

class DatasetSmartHome(Dataset):

    def __init__(self, split: str):
        self.segmenter = VnCoreNLPCustom()
        self.tokenizer = PhoBERTTokenizerCustom()
        self.alignmentor = alignmentLabel()

        # B1. lấy toàn bộ dự liệu từ buildModel/buildDataset/final_dataset/ { chia ra validate.json, train.json, test.jsonl}
        ROOT_PATH = Path(__file__).resolve().parents[1]/'buildDataset'/'final_dataset'

        # splip là train, test hoặc vailidate.json
        if split.strip() == "":
            raise ValueError("Split không hợp lệ")

        data_lines = []
        with open(file=ROOT_PATH/f"{split}.jsonl",  mode="r",  encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    data_lines.append(json.loads(line))

        # B1.5. lấy nhãn
        LABEL_PATH = Path(__file__).resolve().parents[1]/'configLabel'/'label_maps.json'
        with open(file=LABEL_PATH, mode="r",encoding="utf-8") as f:
            label_maps = json.load(f)

        # Khởi tạo thanh tiến trình (phụ thôi, ko có cũng ko sao)
        progress_bar = tqdm(data_lines, desc=f"Preprocessing {split}", total=len(data_lines), unit="sample", dynamic_ncols=True)

        # B2. lấy từng data_lines[i], cho đi qua các quy trình xử lý
        # 1 mẫu input
        # {
        #     "text": "Bật đèn phòng khách sau 10 phút",
        #     "intent": "TURN_ON",
        #     "tags": ["đèn", "phòng khách"],
        #     "time": {
        #         "SCHEDULED_DELAY": "10 phút"
        #     }
        # }
        self.samples = []
        for sample in progress_bar:

            text = sample["text"]
            segmented_text = self.segmenter.segment(text)

            tokenized_text = self.tokenizer.tokenize(segmented_text)

            word_ids = tokenized_text.word_ids
            input_ids = tokenized_text.input_ids
            attention_mask = tokenized_text.attention_mask
            intent_label = label_maps["intent2id"][sample["intent"]]

            # với tag_labels và time_labels cần thuật toán riêng
            # input đã có 
            # "text": "Bật đèn phòng khách sạn sau 10 phút" 
            # còn có segmented rồi : "Bật đèn phòng_khách sạn sau 10 phút" 
            #                      :  0   1      2        3    4  5     6
            # còn có subword rồi  :s, Bật, đèn, phòng_@@, kh, ách, sạn sau, 10, phút, /s
            #                      -   0   1     2       2    2    3    4    5    6  -
            # "tags": ["đèn", "phòng khách sạn"],

            # tiến hành, từ tags => [1, (2, 3)]
            # =>                  [0,  0,  1,    1,    -100,-100,  2,   0,   0,   0,   0]
            tags = sample["device_entities"]
            time = sample["schedule_entities"]

            tag_labels = self.alignmentor.alignmentTag(tokenized_text, text, tags)
            time_labels = self.alignmentor.alignmentSchedule(tokenized_text, text, time)

            # Kiểm tra kích thước dữ liệu
            if len(input_ids) != len(attention_mask) or len(input_ids) != len(tag_labels) or len(input_ids) != len(time_labels) or len(input_ids) != len(word_ids):
                raise ValueError(f"Kích thước dữ liệu không khớp: {text}")
            
            # B3. Chuyển sang Tensor và lưu mẫu dữ liệu, kèm thêm 1 đối tượng TokenizedText để xử lý sau này
            self.samples.append({
                "input_ids": torch.tensor(input_ids, dtype=torch.long),
                "attention_mask": torch.tensor(attention_mask, dtype=torch.long),
                "intent_label": torch.tensor(intent_label, dtype=torch.long),
                "tag_labels": torch.tensor(tag_labels, dtype=torch.long),
                "time_labels": torch.tensor(time_labels, dtype=torch.long),

                "word_ids": word_ids
            })

            # {
            #     "input_ids": tensor([0, 125, 456, 3200, 450, 680, 85, 100, 200, 2]),
            #     "attention_mask": tensor([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]),
            #     "intent_label": tensor(2),
            #     "tag_labels": tensor([-100, 0, 1, 1, -100, -100, 0, 0, 0, -100]),
            #     "time_labels": tensor([-100, 0, 0, 0, -100, -100, 0, 3, 4, -100]),

         

    def __getitem__(self, index):
        return self.samples[index]

    def __len__(self):
        return len(self.samples)