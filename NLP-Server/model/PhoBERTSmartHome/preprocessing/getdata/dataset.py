import json
from pathlib import Path

import torch
from torch.utils.data import Dataset
from tqdm.auto import tqdm

from model.PhoBERTSmartHome.preprocessing.word_segment import WordSegmenter
from model.PhoBERTSmartHome.preprocessing.phobert_tokenizer import PhoBERTTokenizer
from model.PhoBERTSmartHome.preprocessing.label_alignment import align_labels, load_label_maps


# %% 1. CẤU HÌNH

# Thư mục gốc NLP-Server
PROJECT_ROOT = Path(__file__).resolve().parents[4]

DATASET_DIR = PROJECT_ROOT / "model" / "data" / "dataset"

SPLITS_DIR = DATASET_DIR / "splits"

# %% 2. CLASS DATASET

class SmartHomeDataset(Dataset):

    # 2.1. Constructor
    def __init__(self, split: str, segmenter: WordSegmenter, tokenizer: PhoBERTTokenizer):
        # Kiểm tra tập dữ liệu được chọn
        if split not in ("train", "validation", "test"):
            raise ValueError("split phải là train, validation hoặc test")

        # 2.2. Gán các thuộc tính
        self.split = split
        self.segmenter = segmenter
        self.tokenizer = tokenizer
        self.label_maps = load_label_maps()
        self.file_path = SPLITS_DIR / f"{split}.jsonl"

        # Danh sách các mẫu đã tiền xử lý
        self.samples = []

        # 2.3. Đọc Dataset
        with open(self.file_path, "r", encoding="utf-8") as file:
            lines = [line for line in file if line.strip()]

        # 2.4. Khởi tạo thanh tiến trình
        progress_bar = tqdm(lines, desc=f"Preprocessing {split}", total=len(lines), unit="sample", dynamic_ncols=True)

        # 2.5. Tiền xử lý từng mẫu
        for line in progress_bar:
            # B1. Đọc mẫu JSON
            sample = json.loads(line)

            # B2. Chuyển Intent thành ID
            intent_id = self.label_maps["intent2id"][sample["intent"]]

            # B3. Word Segmentation
            segmented = segmenter.segment(sample["text"])

            # B4. PhoBERT Tokenization
            tokenized = tokenizer.encode(segmented)

            # B5. Label Alignment
            aligned = align_labels(sample, tokenized, self.label_maps)

            # B6. Chuyển sang Tensor và lưu lại
            self.samples.append({
                "input_ids": torch.tensor(tokenized.input_ids, dtype=torch.long),
                "attention_mask": torch.tensor(tokenized.attention_mask, dtype=torch.long),
                "intent_label": torch.tensor(intent_id, dtype=torch.long),
                "tag_labels": torch.tensor(aligned["tag_labels"], dtype=torch.long),
                "time_labels": torch.tensor(aligned["time_labels"], dtype=torch.long)
            })

    # 2.6. Trả về số lượng mẫu
    def __len__(self):
        return len(self.samples)

    # 2.7. Trả về một mẫu dữ liệu
    def __getitem__(self, index):
        return self.samples[index]


# %% 3. KIỂM THỬ ĐỘC LẬP

if __name__ == "__main__":
    # B1. Khởi tạo WordSegmenter
    segmenter = WordSegmenter(model_dir="D:/vncorenlp")

    # B2. Khởi tạo PhoBERTTokenizer
    tokenizer = PhoBERTTokenizer()

    # B3. Khởi tạo Dataset
    dataset = SmartHomeDataset(split="train", segmenter=segmenter, tokenizer=tokenizer)

    # B4. Kiểm tra số lượng mẫu
    print("\n===== DATASET TEST =====")
    print("Số lượng mẫu:", len(dataset))

    assert len(dataset) > 0

    # B5. Lấy mẫu đầu tiên
    sample = dataset[0]
    print("\nMẫu đầu tiên:")

    for key, value in sample.items():
        print(key, ":", value)

    # B6. Kiểm tra kiểu dữ liệu
    for tensor in sample.values():
        assert tensor.dtype == torch.long

    # B7. Kiểm tra kích thước
    length = len(sample["input_ids"])

    assert len(sample["attention_mask"]) == length
    assert len(sample["tag_labels"]) == length
    assert len(sample["time_labels"]) == length
    assert sample["intent_label"].ndim == 0

    print("\n===== DATASET TEST PASSED =====")