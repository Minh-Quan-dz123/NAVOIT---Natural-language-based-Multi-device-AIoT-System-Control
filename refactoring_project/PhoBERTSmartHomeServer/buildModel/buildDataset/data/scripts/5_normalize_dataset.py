import json
import shutil
import unicodedata

from pathlib import Path

from model.PhoBERTSmartHome.preprocessing.word_segment import WordSegmenter

# %% 1. CẤU HÌNH

ROOT = Path(__file__).resolve().parents[1]

SPLITS_DIR = ROOT / "dataset" / "splits"

BACKUP_DIR = ROOT / "dataset" / "splits_backup"

SPLITS = ["train", "validation", "test"]

VNCORENLP_DIR = "D:/vncorenlp"

# Các dấu thanh tiếng Việt
TONE_MARKS = {
    "\u0300",  # Huyền
    "\u0301",  # Sắc
    "\u0303",  # Ngã
    "\u0309",  # Hỏi
    "\u0323"   # Nặng
}


# %% 2. TÁCH DẤU THANH KHỎI CHUỖI

def separate_tones(text):

    decomposed = unicodedata.normalize("NFD", text)

    characters = []
    tones = []

    for char in decomposed:

        if char in TONE_MARKS:
            tones.append(char)

        else:
            characters.append(char)

    base_text = "".join(characters)

    return base_text, sorted(tones)


# %% 3. KIỂM TRA THAY ĐỔI AN TOÀN

def validate_normalization(old_text, new_text):

    # Không cho phép thay đổi độ dài
    if len(old_text) != len(new_text):

        raise ValueError(
            "Độ dài văn bản thay đổi:\n"
            f"Old: {old_text}\n"
            f"New: {new_text}"
        )

    old_words = old_text.split(" ")
    new_words = new_text.split(" ")

    # Không cho phép thay đổi số âm tiết
    if len(old_words) != len(new_words):

        raise ValueError("Số âm tiết thay đổi")

    for old_word, new_word in zip(old_words, new_words):

        # Giữ nguyên vị trí ranh giới âm tiết
        if len(old_word) != len(new_word):

            raise ValueError(
                f"Độ dài thay đổi: {old_word} -> {new_word}"
            )

        old_base, old_tones = separate_tones(old_word)

        new_base, new_tones = separate_tones(new_word)

        # Kiểm tra các ký tự cơ sở
        if old_base != new_base:

            raise ValueError(
                f"Nội dung thay đổi: {old_word} -> {new_word}"
            )

        # Kiểm tra dấu thanh
        if old_tones != new_tones:

            raise ValueError(
                f"Dấu thanh thay đổi: {old_word} -> {new_word}"
            )


# %% 4. CHUẨN HÓA MỘT SAMPLE

def normalize_sample(sample, segmenter):

    old_text = sample["text"]

    # B1. Đưa qua VnCoreNLP
    segmented = segmenter.segment(old_text)

    new_text = segmented.original

    # B2. Kiểm tra sự thay đổi
    validate_normalization(old_text, new_text)

    # B3. Cập nhật nội dung Entity
    for field in ("device_entities", "schedule_entities"):

        for entity in sample[field]:

            start = entity["start"]
            end = entity["end"]

            # Kiểm tra offset ban đầu
            if not 0 <= start < end <= len(old_text):

                raise ValueError(
                    f"Offset không hợp lệ: {entity}"
                )

            old_entity_text = old_text[start:end]

            if old_entity_text != entity["text"]:

                raise ValueError(
                    f"Entity gốc không khớp offset: {entity}"
                )

            # Lấy nội dung Entity sau chuẩn hóa
            new_entity_text = new_text[start:end]

            # Kiểm tra thay đổi bên trong Entity
            validate_normalization(
                old_entity_text,
                new_entity_text
            )

            # Cập nhật nội dung Entity
            entity["text"] = new_entity_text

    # B4. Cập nhật text
    sample["text"] = new_text

    return old_text != new_text


# %% 5. CHUẨN HÓA MỘT TẬP DỮ LIỆU

def normalize_split(split, segmenter):

    file_path = SPLITS_DIR / f"{split}.jsonl"

    samples = []

    total_count = 0
    changed_count = 0
    error_count = 0

    print(f"\n===== NORMALIZE {split.upper()} =====")

    with file_path.open("r", encoding="utf-8") as file:

        for line in file:

            if not line.strip():
                continue

            sample = json.loads(line)

            total_count += 1

            try:

                old_text = sample["text"]

                changed = normalize_sample(
                    sample,
                    segmenter
                )

                if changed:

                    changed_count += 1

                    # In 5 trường hợp thay đổi đầu tiên
                    if changed_count <= 5:

                        print(f"\nID: {sample['id']}")

                        print("Old:", old_text)

                        print("New:", sample["text"])

                samples.append(sample)

            except Exception as error:

                error_count += 1

                print(f"\nERROR ID: {sample['id']}")

                print("Error:", repr(error))

            if total_count % 500 == 0:

                print(
                    f"Đã xử lý: {total_count} | "
                    f"Thay đổi: {changed_count} | "
                    f"Lỗi: {error_count}"
                )

    print(f"\n--- RESULT {split.upper()} ---")

    print("Tổng số mẫu:", total_count)

    print("Số mẫu thay đổi:", changed_count)

    print("Số mẫu không thay đổi:",
          total_count - changed_count - error_count)

    print("Số mẫu lỗi:", error_count)

    return samples, total_count, changed_count, error_count


# %% 6. KIỂM TRA TRÙNG LẶP SAU CHUẨN HÓA

def check_duplicates(all_splits):

    used_ids = set()

    used_texts = {}

    for split, samples in all_splits.items():

        for sample in samples:

            sample_id = sample["id"]

            text = sample["text"]

            # Kiểm tra trùng ID
            if sample_id in used_ids:

                raise ValueError(
                    f"Trùng ID: {sample_id}"
                )

            # Kiểm tra trùng text
            if text in used_texts:

                raise ValueError(
                    f"Trùng text sau chuẩn hóa:\n"
                    f"Text: {text}\n"
                    f"Sample cũ: {used_texts[text]}\n"
                    f"Sample mới: {sample_id} ({split})"
                )

            used_ids.add(sample_id)

            used_texts[text] = f"{sample_id} ({split})"

    print("\nDUPLICATE CHECK PASSED")


# %% 7. SAO LƯU DATASET GỐC

def backup_dataset():

    if BACKUP_DIR.exists():

        raise FileExistsError(
            f"Thư mục backup đã tồn tại: {BACKUP_DIR}"
        )

    shutil.copytree(
        SPLITS_DIR,
        BACKUP_DIR
    )

    print("\nĐã sao lưu Dataset tại:")

    print(BACKUP_DIR)


# %% 8. LƯU DATASET SAU CHUẨN HÓA

def save_dataset(all_splits):

    # Tạo tất cả file tạm trước khi ghi đè
    for split, samples in all_splits.items():

        temp_path = SPLITS_DIR / f"{split}.jsonl.tmp"

        with temp_path.open("w", encoding="utf-8") as file:

            for sample in samples:

                line = json.dumps(
                    sample,
                    ensure_ascii=False
                )

                file.write(line + "\n")

    # Thay thế file gốc
    for split in SPLITS:

        temp_path = SPLITS_DIR / f"{split}.jsonl.tmp"

        file_path = SPLITS_DIR / f"{split}.jsonl"

        temp_path.replace(file_path)

        print("Đã lưu:", file_path)


# %% 9. MAIN

def main():

    segmenter = WordSegmenter(
        model_dir=VNCORENLP_DIR
    )

    all_splits = {}

    total_samples = 0
    total_changed = 0
    total_errors = 0

    # B1. Chuẩn hóa tất cả các tập
    for split in SPLITS:

        samples, count, changed, errors = normalize_split(
            split,
            segmenter
        )

        all_splits[split] = samples

        total_samples += count

        total_changed += changed

        total_errors += errors

    # B2. In thống kê
    print("\n===== NORMALIZATION RESULT =====")

    print("Tổng số mẫu:", total_samples)

    print("Số mẫu thay đổi:", total_changed)

    print("Số mẫu không thay đổi:",
          total_samples - total_changed - total_errors)

    print("Số mẫu lỗi:", total_errors)

    # B3. Kiểm tra lỗi
    if total_errors > 0:

        print("\nNORMALIZATION FAILED")

        print("Không ghi đè Dataset.")

        raise SystemExit(1)

    # Kiểm tra không bị mất mẫu
    saved_count = sum(
        len(samples)
        for samples in all_splits.values()
    )

    if saved_count != total_samples:

        raise ValueError("Số lượng mẫu không khớp")

    # B4. Kiểm tra trùng lặp
    check_duplicates(all_splits)

    # B5. Sao lưu Dataset gốc
    backup_dataset()

    # B6. Lưu Dataset mới
    save_dataset(all_splits)

    print("\n===== NORMALIZATION COMPLETED =====")


if __name__ == "__main__":

    main()