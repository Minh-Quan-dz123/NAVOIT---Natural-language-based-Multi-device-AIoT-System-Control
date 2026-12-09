import json
import torch

from pathlib import Path
from collections import Counter

from model.PhoBERTSmartHome.preprocessing.word_segment import WordSegmenter
from model.PhoBERTSmartHome.preprocessing.phobert_tokenizer import PhoBERTTokenizer

from model.PhoBERTSmartHome.preprocessing.label_alignment import (
    align_labels,
    load_label_maps
)

from model.PhoBERTSmartHome.preprocessing.getdata.dataset import SmartHomeDataset
from model.PhoBERTSmartHome.preprocessing.getdata.dataloader import create_dataloader

# %% 1. CẤU HÌNH

ROOT = Path(__file__).resolve().parents[3]

SPLITS_DIR = ROOT / "model" / "data" / "dataset" / "splits"

ERROR_REPORT_PATH = (
    ROOT
    / "model"
    / "training_pipeline"
    / "result"
    / "reports"
    / "preprocessing_errors.jsonl"
)

SPLITS = ["train", "validation", "test"]

ERROR_THRESHOLD = 8.0

BATCH_SIZE = 8


# %% 2. PHÂN LOẠI LỖI

def classify_error(error: Exception, stage: str) -> str:

    message = str(error)

    if stage == "LABEL_ALIGNMENT":

        if (
            "cắt ngang" in message
            or "Ranh giới word không khớp" in message
        ):
            return "WORD_ENTITY_CONFLICT"

    return stage


# %% 3. KIỂM THỬ MỘT SAMPLE

def test_sample(sample, segmenter, tokenizer, label_maps):

    stage = "WORD_SEGMENTATION"

    try:

        # B1. Word Segmentation
        segmented = segmenter.segment(sample["text"])

        # B2. Tokenization
        stage = "TOKENIZATION"

        tokenized = tokenizer.encode(segmented)

        # B3. Label Alignment
        stage = "LABEL_ALIGNMENT"

        aligned = align_labels(
            sample,
            tokenized,
            label_maps
        )

        # B4. Kiểm tra kết quả
        stage = "OUTPUT_VALIDATION"

        length = len(tokenized.input_ids)

        assert len(tokenized.attention_mask) == length
        assert len(tokenized.word_ids) == length
        assert len(aligned["tag_labels"]) == length
        assert len(aligned["time_labels"]) == length

        assert sample["intent"] in label_maps["intent2id"]

        seen_words = set()

        for index, word_id in enumerate(tokenized.word_ids):

            tag_id = aligned["tag_labels"][index]
            time_id = aligned["time_labels"][index]

            # Special token hoặc subword phụ
            if word_id is None or word_id in seen_words:

                assert tag_id == -100
                assert time_id == -100

            # Subword đầu tiên của word
            else:

                assert tag_id in label_maps["tag2id"].values()

                assert time_id in label_maps["time2id"].values()

                seen_words.add(word_id)

        # Kiểm tra tokenizer có làm mất word không
        assert seen_words == set(range(len(tokenized.words)))

        return length, None

    except Exception as error:

        error_info = {
            "id": sample["id"],
            "text": sample["text"],
            "intent": sample["intent"],
            "template_group": sample["template_group"],
            "error_type": classify_error(error, stage),
            "error_message": repr(error)
        }

        return 0, error_info


# %% 4. KIỂM THỬ TOÀN BỘ PREPROCESSING

def test_preprocessing(segmenter, tokenizer):

    label_maps = load_label_maps()

    total_samples = 0

    max_length = 0

    all_errors = []

    total_error_types = Counter()

    for split in SPLITS:

        print(f"\n===== PREPROCESSING {split.upper()} =====")

        file_path = SPLITS_DIR / f"{split}.jsonl"

        count = 0
        error_count = 0

        error_types = Counter()

        with file_path.open("r", encoding="utf-8") as file:

            for line in file:

                if not line.strip():
                    continue

                sample = json.loads(line)

                count += 1

                length, error = test_sample(
                    sample,
                    segmenter,
                    tokenizer,
                    label_maps
                )

                if error is not None:

                    error_count += 1

                    error["split"] = split

                    all_errors.append(error)

                    error_type = error["error_type"]

                    error_types[error_type] += 1

                    total_error_types[error_type] += 1

                    # In 5 lỗi đầu tiên của mỗi tập
                    if error_count <= 5:

                        print(f"\nID: {error['id']}")

                        print("Text:", error["text"])

                        print("Error type:", error_type)

                        print("Error:", error["error_message"])

                else:

                    max_length = max(max_length, length)

                # In tiến độ
                if count % 500 == 0:

                    print(
                        f"Đã kiểm tra {count} mẫu | "
                        f"Lỗi: {error_count}"
                    )

        if count == 0:
            raise ValueError(f"Tập {split} rỗng")

        total_samples += count

        error_rate = error_count / count * 100

        print(f"\n--- RESULT {split.upper()} ---")

        print("Tổng số mẫu:", count)

        print("Số mẫu hợp lệ:", count - error_count)

        print("Số mẫu lỗi:", error_count)

        print(f"Tỷ lệ lỗi: {error_rate:.2f}%")

        print("\nPhân loại lỗi:")

        for error_type, num_errors in error_types.items():

            print(f"{error_type}: {num_errors}")

    # Tổng hợp kết quả
    total_errors = len(all_errors)

    total_error_rate = total_errors / total_samples * 100

    conflict_count = total_error_types["WORD_ENTITY_CONFLICT"]

    conflict_rate = conflict_count / total_samples * 100

    other_errors = total_errors - conflict_count

    print("\n===== PREPROCESSING RESULT =====")

    print("Tổng số mẫu:", total_samples)

    print("Số mẫu hợp lệ:", total_samples - total_errors)

    print("Tổng số mẫu lỗi:", total_errors)

    print(f"Tỷ lệ lỗi tổng thể: {total_error_rate:.2f}%")

    print("Max token length hợp lệ:", max_length)

    print("\n--- ERROR DISTRIBUTION ---")

    for error_type, count in total_error_types.items():

        print(f"{error_type}: {count}")

    print("\n--- WORD ENTITY CONFLICT ---")

    print("Số mẫu xung đột:", conflict_count)

    print(f"Tỷ lệ xung đột: {conflict_rate:.2f}%")

    print("Số mẫu mắc lỗi khác:", other_errors)

    # Lưu báo cáo lỗi
    save_error_report(all_errors)

    # Đưa ra quyết định
    print("\n===== RECOMMENDATION =====")

    if total_errors == 0:

        print("Giữ nguyên pipeline hiện tại.")

    elif other_errors > 0:

        print("Cần kiểm tra và sửa các lỗi khác trước.")

    elif conflict_rate <= ERROR_THRESHOLD:

        print("Giữ nguyên VnCoreNLP.")

        print("Có thể loại bỏ các mẫu xung đột.")

    else:

        print("Tỷ lệ xung đột vượt quá 8%.")

        print("Cần thiết kế lại pipeline không dùng VnCoreNLP.")

    return total_errors == 0


# %% 5. LƯU DANH SÁCH MẪU LỖI

def save_error_report(errors: list):

    ERROR_REPORT_PATH.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    with ERROR_REPORT_PATH.open(
        "w",
        encoding="utf-8"
    ) as file:

        for error in errors:

            line = json.dumps(
                error,
                ensure_ascii=False
            )

            file.write(line + "\n")

    print("\nĐã lưu báo cáo lỗi tại:")

    print(ERROR_REPORT_PATH)


# %% 6. KIỂM THỬ DATASET VÀ DATALOADER

def test_dataloader(segmenter, tokenizer):

    pad_token_id = tokenizer.tokenizer.pad_token_id

    for split in SPLITS:

        print(f"\n===== DATALOADER {split.upper()} =====")

        dataset = SmartHomeDataset(
            split=split,
            segmenter=segmenter,
            tokenizer=tokenizer
        )

        dataloader = create_dataloader(
            dataset=dataset,
            batch_size=BATCH_SIZE
        )

        sample_count = 0

        for batch in dataloader:

            input_ids = batch["input_ids"]
            attention_mask = batch["attention_mask"]
            intent_label = batch["intent_label"]
            tag_labels = batch["tag_labels"]
            time_labels = batch["time_labels"]

            # Kiểm tra shape
            assert input_ids.ndim == 2

            assert input_ids.shape == attention_mask.shape

            assert input_ids.shape == tag_labels.shape

            assert input_ids.shape == time_labels.shape

            assert intent_label.shape == (input_ids.shape[0],)

            # Kiểm tra kiểu dữ liệu
            for tensor in batch.values():

                assert tensor.dtype == torch.long

            # Kiểm tra attention mask
            assert torch.all(
                (attention_mask == 0)
                | (attention_mask == 1)
            )

            # Kiểm tra padding
            padding = attention_mask == 0

            assert torch.all(
                input_ids[padding] == pad_token_id
            )

            assert torch.all(
                tag_labels[padding] == -100
            )

            assert torch.all(
                time_labels[padding] == -100
            )

            sample_count += input_ids.shape[0]

        # Kiểm tra không bị mất mẫu
        assert sample_count == len(dataset)

        print("Dataset size:", len(dataset))

        print("Number of batches:", len(dataloader))

        print("Samples processed:", sample_count)

        print("DATALOADER PASSED")


# %% 7. MAIN

def main():

    segmenter = WordSegmenter(
        model_dir="D:/vncorenlp"
    )

    tokenizer = PhoBERTTokenizer(
        model_name="vinai/phobert-base-v2",
        max_length=256
    )

    # Kiểm thử toàn bộ preprocessing
    passed = test_preprocessing(
        segmenter,
        tokenizer
    )

    # Nếu preprocessing có lỗi
    # thì chưa kiểm thử DataLoader
    if not passed:

        print("\n===== PREPROCESSING FAILED =====")

        print("Tạm thời bỏ qua kiểm thử DataLoader.")

        raise SystemExit(1)

    # Kiểm thử Dataset và DataLoader
    test_dataloader(
        segmenter,
        tokenizer
    )

    print("\n===== ALL TESTS PASSED =====")


if __name__ == "__main__":

    main()