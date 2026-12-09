import json
import shutil

from pathlib import Path
from collections import Counter


# %% 1. CẤU HÌNH

ROOT = Path(__file__).resolve().parents[1]

SPLITS_DIR = ROOT / "dataset" / "splits"

BACKUP_DIR = ROOT / "dataset" / "splits_normalized_backup"

REJECTED_DIR = ROOT / "dataset" / "rejected"

ERROR_REPORT_PATH = (
    ROOT.parent
    / "training_pipeline"
    / "result"
    / "reports"
    / "preprocessing_errors.jsonl"
)

SPLITS = ["train", "validation", "test"]
ERROR_THRESHOLD = 8.0
INTENTS = ["TURN_ON", "TURN_OFF", "CANCEL_SCHEDULE", "QUERY_STATUS", "NO_ACTION", "UNKNOWN"]
TIME_TYPES = ["DURATION", "SCHEDULED_DELAY", "SCHEDULED_START_AT", "SCHEDULED_END_AT"]


# %% 2. ĐỌC VÀ GHI FILE JSONL

def load_jsonl(path):
    samples = []

    with path.open("r", encoding="utf-8") as file:
        for line in file:
            if line.strip():
                samples.append(json.loads(line))

    return samples


def save_jsonl(path, samples):
    with path.open("w", encoding="utf-8") as file:
        for sample in samples:
            line = json.dumps(sample, ensure_ascii=False)
            file.write(line + "\n")


# %% 3. ĐỌC DANH SÁCH MẪU LỖI

def load_error_report():
    errors = load_jsonl(ERROR_REPORT_PATH)
    error_maps = {split: {} for split in SPLITS}
    used_ids = set()

    for error in errors:
        sample_id = error["id"]
        split = error["split"]
        error_type = error["error_type"]

        # Chỉ loại bỏ lỗi xung đột Word và Entity
        if error_type != "WORD_ENTITY_CONFLICT":
            raise ValueError(f"Phát hiện lỗi khác: {error_type} tại sample {sample_id}")

        # Kiểm tra tên tập
        if split not in SPLITS:
            raise ValueError(f"Split không hợp lệ: {split}")

        # Không cho phép trùng ID trong báo cáo
        if sample_id in used_ids:
            raise ValueError(f"Trùng ID trong báo cáo lỗi: {sample_id}")

        used_ids.add(sample_id)
        error_maps[split][sample_id] = error

    print("Tổng số mẫu xung đột:", len(errors))

    return error_maps


# %% 4. LỌC MỘT TẬP DỮ LIỆU

def filter_split(split, samples, error_map):
    valid_samples = []
    rejected_samples = []
    found_error_ids = set()

    for sample in samples:
        sample_id = sample["id"]

        # Nếu sample nằm trong danh sách lỗi
        if sample_id in error_map:
            error = error_map[sample_id]

            # Kiểm tra báo cáo lỗi có khớp Dataset hiện tại
            if sample["text"] != error["text"]:
                raise ValueError(f"Text không khớp báo cáo lỗi: {sample_id}")

            if sample["intent"] != error["intent"]:
                raise ValueError(f"Intent không khớp báo cáo lỗi: {sample_id}")

            if sample["template_group"] != error["template_group"]:
                raise ValueError(f"Template không khớp: {sample_id}")

            rejected_samples.append(sample)
            found_error_ids.add(sample_id)
        else:
            valid_samples.append(sample)

    # Kiểm tra tất cả ID lỗi đều được tìm thấy
    missing_ids = set(error_map) - found_error_ids

    if missing_ids:
        raise ValueError(f"Không tìm thấy ID lỗi trong {split}: {missing_ids}")

    # Kiểm tra không bị mất mẫu
    if len(valid_samples) + len(rejected_samples) != len(samples):
        raise ValueError(f"Sai số lượng mẫu trong {split}")

    if len(rejected_samples) != len(error_map):
        raise ValueError(f"Sai số lượng mẫu bị loại trong {split}")

    if not valid_samples:
        raise ValueError(f"Tập {split} rỗng sau khi lọc")

    print(f"\n===== FILTER {split.upper()} =====")
    print("Số mẫu ban đầu:", len(samples))
    print("Số mẫu bị loại:", len(rejected_samples))
    print("Số mẫu còn lại:", len(valid_samples))
    print(f"Tỷ lệ bị loại: {len(rejected_samples) / len(samples) * 100:.2f}%")

    return valid_samples, rejected_samples


# %% 5. THỐNG KÊ DATASET

def get_statistics(samples):
    intent_counts = Counter()
    tag_counts = Counter()
    time_counts = Counter()
    no_time_count = 0
    template_groups = set()

    for sample in samples:
        # Intent
        intent_counts[sample["intent"]] += 1

        # Số lượng TAG
        num_tags = len(sample["device_entities"])
        tag_counts[num_tags] += 1

        # Time Entity
        schedule_entities = sample["schedule_entities"]

        if not schedule_entities:
            no_time_count += 1

        for entity in schedule_entities:
            time_counts[entity["type"]] += 1

        # Template
        template_groups.add(sample["template_group"])

    return {
        "intent_counts": intent_counts,
        "tag_counts": tag_counts,
        "time_counts": time_counts,
        "no_time_count": no_time_count,
        "template_groups": template_groups
    }


# %% 6. IN THỐNG KÊ SAU KHI LỌC

def print_statistics(split, samples):
    statistics = get_statistics(samples)
    total = len(samples)

    print(f"\n===== STATISTICS {split.upper()} =====")
    print("Tổng số mẫu:", total)
    print("Số template_group:", len(statistics["template_groups"]))

    # Intent distribution
    print("\n--- INTENT DISTRIBUTION ---")

    for intent in INTENTS:
        count = statistics["intent_counts"][intent]
        ratio = count / total * 100
        print(f"{intent}: {count} ({ratio:.2f}%)")

    # TAG count distribution
    print("\n--- TAG COUNT DISTRIBUTION ---")

    for num_tags in sorted(statistics["tag_counts"]):
        count = statistics["tag_counts"][num_tags]
        ratio = count / total * 100
        print(f"{num_tags} TAG: {count} ({ratio:.2f}%)")

    # Time entity distribution
    print("\n--- TIME ENTITY DISTRIBUTION ---")

    for time_type in TIME_TYPES:
        count = statistics["time_counts"][time_type]
        print(f"{time_type}: {count}")

    print("Số câu không chứa thời gian:", statistics["no_time_count"])


# %% 7. KIỂM TRA ĐỘ PHỦ NHÃN

def check_label_coverage(all_splits):
    for split, samples in all_splits.items():
        statistics = get_statistics(samples)

        # Phải có đầy đủ 6 Intent
        for intent in INTENTS:
            if statistics["intent_counts"][intent] == 0:
                raise ValueError(f"{split} thiếu Intent: {intent}")

        # Phải có đầy đủ 4 loại Time Entity
        for time_type in TIME_TYPES:
            if statistics["time_counts"][time_type] == 0:
                raise ValueError(f"{split} thiếu Time Entity: {time_type}")

        # Phải có câu không chứa TAG
        if statistics["tag_counts"][0] == 0:
            raise ValueError(f"{split} thiếu câu không chứa TAG")

        # Phải có câu chứa TAG
        if statistics["tag_counts"][0] == len(samples):
            raise ValueError(f"{split} không có câu chứa TAG")

        # Phải có câu không chứa Time Entity
        if statistics["no_time_count"] == 0:
            raise ValueError(f"{split} thiếu câu không chứa thời gian")

    print("\nLABEL COVERAGE CHECK PASSED")


# %% 8. KIỂM TRA DATA LEAKAGE

def check_data_leakage(all_splits):
    used_ids = set()
    used_texts = set()
    used_groups = set()

    for split, samples in all_splits.items():
        ids = {sample["id"] for sample in samples}
        texts = {sample["text"] for sample in samples}
        groups = {sample["template_group"] for sample in samples}

        # Kiểm tra trùng lặp trong từng tập
        if len(ids) != len(samples):
            raise ValueError(f"Trùng ID trong {split}")

        if len(texts) != len(samples):
            raise ValueError(f"Trùng text trong {split}")

        # Kiểm tra giữa các tập
        if used_ids & ids:
            raise ValueError(f"Rò rỉ ID tại {split}")

        if used_texts & texts:
            raise ValueError(f"Rò rỉ text tại {split}")

        if used_groups & groups:
            raise ValueError(f"Rò rỉ template_group tại {split}")

        used_ids.update(ids)
        used_texts.update(texts)
        used_groups.update(groups)

    print("\nDATA LEAKAGE CHECK PASSED")


# %% 9. SAO LƯU VÀ LƯU DATASET

def save_results(valid_splits, rejected_splits):
    # Không ghi đè bản sao lưu cũ
    if BACKUP_DIR.exists():
        raise FileExistsError(f"Backup đã tồn tại: {BACKUP_DIR}")

    if REJECTED_DIR.exists():
        raise FileExistsError(f"Thư mục rejected đã tồn tại: {REJECTED_DIR}")

    # Sao lưu toàn bộ Dataset đã chuẩn hóa
    shutil.copytree(SPLITS_DIR, BACKUP_DIR)

    print("\nĐã sao lưu Dataset tại:")
    print(BACKUP_DIR)

    # Lưu các mẫu bị loại
    REJECTED_DIR.mkdir(parents=True, exist_ok=False)

    for split, samples in rejected_splits.items():
        path = REJECTED_DIR / f"{split}.jsonl"
        save_jsonl(path, samples)
        print("Đã lưu mẫu bị loại:", path)

    # Tạo các file tạm
    for split, samples in valid_splits.items():
        temp_path = SPLITS_DIR / f"{split}.jsonl.tmp"
        save_jsonl(temp_path, samples)

    # Thay thế các file Dataset
    for split in SPLITS:
        temp_path = SPLITS_DIR / f"{split}.jsonl.tmp"
        file_path = SPLITS_DIR / f"{split}.jsonl"
        temp_path.replace(file_path)
        print("Đã lưu Dataset:", file_path)


# %% 10. MAIN

def main():
    # B1. Đọc báo cáo lỗi
    error_maps = load_error_report()

    # B2. Đọc Dataset
    original_splits = {}

    for split in SPLITS:
        path = SPLITS_DIR / f"{split}.jsonl"
        original_splits[split] = load_jsonl(path)

    total_samples = sum(len(samples) for samples in original_splits.values())
    total_errors = sum(len(errors) for errors in error_maps.values())

    if total_samples == 0:
        raise ValueError("Dataset rỗng")

    if total_errors == 0:
        print("Không có mẫu lỗi cần loại bỏ.")
        return

    conflict_rate = total_errors / total_samples * 100

    print("\n===== FILTER CONFIGURATION =====")
    print("Tổng số mẫu:", total_samples)
    print("Tổng số mẫu xung đột:", total_errors)
    print(f"Tỷ lệ xung đột: {conflict_rate:.2f}%")
    print(f"Ngưỡng cho phép: {ERROR_THRESHOLD:.2f}%")

    # B3. Kiểm tra ngưỡng lỗi
    if conflict_rate > ERROR_THRESHOLD:
        raise ValueError("Tỷ lệ xung đột vượt quá ngưỡng cho phép")

    # B4. Lọc từng tập
    valid_splits = {}
    rejected_splits = {}

    for split in SPLITS:
        valid, rejected = filter_split(split, original_splits[split], error_maps[split])
        valid_splits[split] = valid
        rejected_splits[split] = rejected

    # B5. Kiểm tra tổng số mẫu
    total_valid = sum(len(samples) for samples in valid_splits.values())
    total_rejected = sum(len(samples) for samples in rejected_splits.values())

    if total_valid + total_rejected != total_samples:
        raise ValueError("Số lượng mẫu không khớp")

    if total_rejected != total_errors:
        raise ValueError("Số mẫu bị loại không khớp báo cáo lỗi")

    # B6. Kiểm tra Dataset sau lọc
    check_label_coverage(valid_splits)
    check_data_leakage(valid_splits)

    # B7. In thống kê
    for split, samples in valid_splits.items():
        print_statistics(split, samples)

    # B8. Sao lưu và lưu kết quả
    save_results(valid_splits, rejected_splits)

    # B9. Tổng kết
    print("\n===== FILTER DATASET COMPLETED =====")
    print("Số mẫu ban đầu:", total_samples)
    print("Số mẫu bị loại:", total_rejected)
    print("Số mẫu còn lại:", total_valid)
    print(f"Tỷ lệ bị loại: {conflict_rate:.2f}%")
    print(f"Tỷ lệ dữ liệu giữ lại: {total_valid / total_samples * 100:.2f}%")


if __name__ == "__main__":
    main()