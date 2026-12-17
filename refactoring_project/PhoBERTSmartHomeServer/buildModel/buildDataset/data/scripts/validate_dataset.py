# %% 1. IMPORT

import argparse
import json
import unicodedata

from pathlib import Path
from collections import Counter

from model.data.scripts.seed_config import TEMPLATES

# %% 2. CẤU HÌNH


ROOT = Path(__file__).resolve().parents[1]

DATASET_PATH = (
    ROOT / "dataset" / "raw" / "smarthome_seed.jsonl"
)

LABELS_PATH = (
    ROOT / "dataset" / "config" / "labels.json"
)

REQUIRED_FIELDS = [
    "id",
    "text",
    "intent",
    "device_entities",
    "schedule_entities",
    "template_group"
]

ENTITY_FIELDS = [
    "type",
    "text",
    "start",
    "end"
]

# Lưu Intent tương ứng với mỗi template_group
TEMPLATE_INTENTS = {}

for intent, group, template in TEMPLATES:

    TEMPLATE_INTENTS[group] = intent


# %% 3. ĐỌC HỆ THỐNG NHÃN

def load_labels():

    with open(
        LABELS_PATH,
        "r",
        encoding="utf-8"
    ) as file:

        config = json.load(file)

    intents = set(config["intents"])

    time_types = set()

    for label in config["time_tag_labels"]:

        if label.startswith("B-"):

            time_types.add(label[2:])

    return intents, time_types


# %% 4. ĐỌC DATASET

def load_dataset(file_path: Path) -> list:

    dataset = []

    with open(
        file_path,
        "r",
        encoding="utf-8"
    ) as file:

        for line_number, line in enumerate(file, start=1):

            if not line.strip():

                continue

            try:

                sample = json.loads(line)

            except json.JSONDecodeError as error:

                raise ValueError(
                    f"JSON không hợp lệ tại dòng "
                    f"{line_number}: {error}"
                )

            dataset.append(
                (line_number, sample)
            )

    return dataset


# %% 5. CHUẨN HÓA TEXT

def normalize_text(text: str) -> str:

    text = unicodedata.normalize("NFC", text)

    text = text.lower()

    text = " ".join(text.split())

    return text


# %% 6. KIỂM TRA ENTITY

def validate_entities(
    text: str,
    entities: list,
    allowed_types: set
) -> list:

    errors = []

    if not isinstance(entities, list):

        errors.append(
            "Danh sách entity không hợp lệ"
        )

        return errors

    for index, entity in enumerate(entities):

        # Kiểm tra kiểu dữ liệu
        if not isinstance(entity, dict):

            errors.append(
                f"Entity {index} không phải dictionary"
            )

            continue

        # Kiểm tra các trường bắt buộc
        missing_fields = []

        for field in ENTITY_FIELDS:

            if field not in entity:

                missing_fields.append(field)

        if missing_fields:

            errors.append(
                f"Entity {index} thiếu trường: "
                f"{missing_fields}"
            )

            continue

        entity_type = entity["type"]
        entity_text = entity["text"]

        start = entity["start"]
        end = entity["end"]

        # Kiểm tra loại entity
        if (
            not isinstance(entity_type, str)
            or entity_type not in allowed_types
        ):

            errors.append(
                f"Loại entity không hợp lệ: {entity_type}"
            )

        # Kiểm tra nội dung entity
        if (
            not isinstance(entity_text, str)
            or not entity_text.strip()
        ):

            errors.append(
                f"Entity {index} có text không hợp lệ"
            )

            continue

        # Kiểm tra kiểu dữ liệu offset
        if type(start) is not int or type(end) is not int:

            errors.append(
                f"Offset không phải số nguyên: {entity}"
            )

            continue

        # Kiểm tra phạm vi offset
        if not (0 <= start < end <= len(text)):

            errors.append(
                f"Offset nằm ngoài phạm vi: {entity}"
            )

            continue

        # Kiểm tra offset có khớp với text hay không
        if text[start:end] != entity_text:

            errors.append(
                f"Offset không khớp: "
                f"'{entity_text}' != '{text[start:end]}'"
            )

        # Không cho phép khoảng trắng thừa trong entity
        if entity_text != entity_text.strip():

            errors.append(
                f"Entity chứa khoảng trắng thừa: {entity}"
            )

    return errors


# %% 7. KIỂM TRA ENTITY CHỒNG LẤN

def validate_overlap(entities: list) -> list:

    errors = []

    sorted_entities = sorted(
        entities,
        key=lambda entity: entity["start"]
    )

    for index in range(1, len(sorted_entities)):

        previous = sorted_entities[index - 1]

        current = sorted_entities[index]

        if current["start"] < previous["end"]:

            errors.append(
                f"Entity chồng lấn: "
                f"'{previous['text']}' và "
                f"'{current['text']}'"
            )

    return errors


# %% 8. KIỂM TRA MỘT SAMPLE

def validate_sample(
    sample: dict,
    valid_intents: set,
    valid_time_types: set
) -> list:

    errors = []

    if not isinstance(sample, dict):

        errors.append(
            "Sample không phải dictionary"
        )

        return errors

    # Kiểm tra các trường bắt buộc
    for field in REQUIRED_FIELDS:

        if field not in sample:

            errors.append(
                f"Thiếu trường: {field}"
            )

    if errors:

        return errors

    # Lấy dữ liệu
    sample_id = sample["id"]

    text = sample["text"]

    intent = sample["intent"]

    template_group = sample["template_group"]

    device_entities = sample["device_entities"]

    schedule_entities = sample["schedule_entities"]

    # Kiểm tra ID
    if (
        not isinstance(sample_id, str)
        or not sample_id.strip()
    ):

        errors.append("ID không hợp lệ")

    # Kiểm tra text
    if (
        not isinstance(text, str)
        or not text.strip()
    ):

        errors.append("Text không hợp lệ")

        return errors

    # Kiểm tra Unicode
    if text != unicodedata.normalize("NFC", text):

        errors.append(
            "Text chưa được chuẩn hóa Unicode NFC"
        )

    # Kiểm tra marker còn sót lại
    if "[[" in text or "]]" in text:

        errors.append(
            "Text còn chứa marker entity"
        )

    # Kiểm tra placeholder còn sót lại
    if "{" in text or "}" in text:

        errors.append(
            "Text còn chứa placeholder"
        )

    # Kiểm tra khoảng trắng
    if text != " ".join(text.split()):

        errors.append(
            "Text chứa khoảng trắng không hợp lệ"
        )

    # Kiểm tra Intent
    if (
        not isinstance(intent, str)
        or intent not in valid_intents
    ):

        errors.append(
            f"Intent không hợp lệ: {intent}"
        )

    # Kiểm tra template_group
    if (
        not isinstance(template_group, str)
        or template_group not in TEMPLATE_INTENTS
    ):

        errors.append(
            f"Template group không tồn tại: "
            f"{template_group}"
        )

    else:

        expected_intent = TEMPLATE_INTENTS[template_group]

        if intent != expected_intent:

            errors.append(
                f"Intent không khớp template: "
                f"{intent} != {expected_intent}"
            )

    # Kiểm tra Device Entity
    device_errors = validate_entities(
        text=text,
        entities=device_entities,
        allowed_types={"TAG"}
    )

    errors.extend(device_errors)

    # Kiểm tra Schedule Entity
    schedule_errors = validate_entities(
        text=text,
        entities=schedule_entities,
        allowed_types=valid_time_types
    )

    errors.extend(schedule_errors)

    # Chỉ kiểm tra overlap khi entity hợp lệ
    if not device_errors and not schedule_errors:

        all_entities = (
            device_entities + schedule_entities
        )

        overlap_errors = validate_overlap(
            all_entities
        )

        errors.extend(overlap_errors)

        # Các Intent này phải có đối tượng
        if intent in [
            "TURN_ON",
            "TURN_OFF",
            "CANCEL_SCHEDULE",
            "QUERY_STATUS"
        ]:

            if not device_entities:

                errors.append(
                    f"Intent {intent} không có TAG"
                )

    return errors


# %% 9. KIỂM TRA TOÀN BỘ DATASET

def validate_dataset(
    dataset: list,
    valid_intents: set,
    valid_time_types: set
):

    errors = []

    valid_samples = []

    used_ids = set()

    used_texts = set()

    # Duyệt từng sample
    for line_number, sample in dataset:

        sample_errors = validate_sample(
            sample=sample,
            valid_intents=valid_intents,
            valid_time_types=valid_time_types
        )

        # Kiểm tra ID trùng lặp
        if isinstance(sample, dict):

            sample_id = sample.get("id")

            if isinstance(sample_id, str):

                if sample_id in used_ids:

                    sample_errors.append(
                        f"ID bị trùng: {sample_id}"
                    )

                used_ids.add(sample_id)

            # Kiểm tra text trùng lặp
            text = sample.get("text")

            if isinstance(text, str):

                text_key = normalize_text(text)

                if text_key in used_texts:

                    sample_errors.append(
                        f"Text bị trùng: {text}"
                    )

                used_texts.add(text_key)

        # Lưu lỗi của sample
        if sample_errors:

            errors.append({
                "line": line_number,
                "errors": sample_errors,
                "sample": sample
            })

        else:

            valid_samples.append(sample)

    return valid_samples, errors


# %% 10. THỐNG KÊ DATASET

def print_statistics(dataset: list):

    intent_counts = Counter()

    tag_counts = Counter()

    time_counts = Counter()

    template_counts = Counter()

    total_tags = 0

    total_time_entities = 0

    no_time_count = 0

    for sample in dataset:

        # Intent
        intent_counts[sample["intent"]] += 1

        # TAG
        num_tags = len(
            sample["device_entities"]
        )

        tag_counts[num_tags] += 1

        total_tags += num_tags

        # Time Entity
        num_time_entities = len(
            sample["schedule_entities"]
        )

        total_time_entities += num_time_entities

        if num_time_entities == 0:

            no_time_count += 1

        for entity in sample["schedule_entities"]:

            time_counts[entity["type"]] += 1

        # Template
        template_counts[
            sample["template_group"]
        ] += 1

    # Thống kê tổng quan
    print("\n===== DATASET STATISTICS =====")

    print("Tổng số mẫu hợp lệ:", len(dataset))

    print("Tổng số TAG:", total_tags)

    print(
        "Tổng số Time Entity:",
        total_time_entities
    )

    print(
        "Số câu không chứa thời gian:",
        no_time_count
    )

    print(
        f"Số template được sử dụng: "
        f"{len(template_counts)}/{len(TEMPLATE_INTENTS)}"
    )

    # Thống kê Intent
    print("\n--- INTENT DISTRIBUTION ---")

    for intent, count in sorted(intent_counts.items()):

        ratio = count / len(dataset) * 100

        print(
            f"{intent}: "
            f"{count} ({ratio:.2f}%)"
        )

    # Thống kê số TAG
    print("\n--- TAG COUNT DISTRIBUTION ---")

    for num_tags, count in sorted(tag_counts.items()):

        ratio = count / len(dataset) * 100

        print(
            f"{num_tags} TAG: "
            f"{count} ({ratio:.2f}%)"
        )

    # Thống kê Time Entity
    print("\n--- TIME ENTITY DISTRIBUTION ---")

    for time_type, count in sorted(time_counts.items()):

        print(f"{time_type}: {count}")

    return intent_counts, time_counts


# %% 11. KIỂM TRA ĐỘ PHỦ NHÃN

def check_label_coverage(
    intent_counts: dict,
    time_counts: dict,
    valid_intents: set,
    valid_time_types: set
) -> list:

    errors = []

    for intent in sorted(valid_intents):

        if intent_counts.get(intent, 0) == 0:

            errors.append(
                f"Dataset thiếu Intent: {intent}"
            )

    for time_type in sorted(valid_time_types):

        if time_counts.get(time_type, 0) == 0:

            errors.append(
                f"Dataset thiếu Time Entity: {time_type}"
            )

    return errors


# %% 12. IN DANH SÁCH LỖI

def print_errors(errors: list):

    print("\n===== DATASET ERRORS =====")

    # Chỉ in 20 sample lỗi đầu tiên
    for item in errors[:20]:

        print(f"\nDòng: {item['line']}")

        sample = item["sample"]

        if isinstance(sample, dict):

            print("ID:", sample.get("id"))

            print("Text:", sample.get("text"))

        for error in item["errors"]:

            print("-", error)

    if len(errors) > 20:

        print(
            f"\nCòn {len(errors) - 20} "
            f"sample lỗi chưa hiển thị"
        )


# %% 13. MAIN

def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--input",
        type=Path,
        default=DATASET_PATH
    )

    args = parser.parse_args()

    # Kiểm tra file tồn tại
    if not args.input.is_file():

        raise FileNotFoundError(args.input)

    # Đọc hệ thống nhãn
    valid_intents, valid_time_types = load_labels()

    # Đọc Dataset
    dataset = load_dataset(args.input)

    if not dataset:

        raise ValueError("Dataset rỗng")

    print("Dataset:", args.input)

    print("Tổng số mẫu:", len(dataset))

    # Kiểm tra toàn bộ Dataset
    valid_samples, errors = validate_dataset(
        dataset=dataset,
        valid_intents=valid_intents,
        valid_time_types=valid_time_types
    )

    # In kết quả
    print("\n===== VALIDATION RESULT =====")

    print("Tổng số mẫu:", len(dataset))

    print("Số mẫu hợp lệ:", len(valid_samples))

    print("Số mẫu lỗi:", len(errors))

    if errors:

        print_errors(errors)

    coverage_errors = []

    # Thống kê và kiểm tra độ phủ nhãn
    if valid_samples:

        intent_counts, time_counts = print_statistics(
            valid_samples
        )

        coverage_errors = check_label_coverage(
            intent_counts=intent_counts,
            time_counts=time_counts,
            valid_intents=valid_intents,
            valid_time_types=valid_time_types
        )

    if coverage_errors:

        print("\n===== LABEL COVERAGE ERRORS =====")

        for error in coverage_errors:

            print("-", error)

    # Kết luận
    if errors or coverage_errors:

        print("\n===== VALIDATION FAILED =====")

        return 1

    print("\n===== VALIDATION PASSED =====")

    return 0


if __name__ == "__main__":

    raise SystemExit(main())