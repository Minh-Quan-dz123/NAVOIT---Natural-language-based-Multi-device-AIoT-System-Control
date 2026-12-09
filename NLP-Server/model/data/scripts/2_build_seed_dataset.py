# Đọc seed_config.py
#     ↓
# Phân bổ 10.000 mẫu theo Intent
#     ↓
# Phân bổ theo dạng thời gian
#     ↓
# Luân phiên chọn template
#     ↓
# Chọn số lượng TAG
#     ↓
# Random giá trị placeholder
#     ↓
# Trích xuất entity và character offset
#     ↓
# Loại bỏ câu trùng lặp
#     ↓
# Xáo trộn Dataset
#     ↓
# Lưu JSONL và in thống kê


# %% 1. IMPORT

import argparse
import json
import random
import re
import unicodedata

from pathlib import Path
from collections import Counter
from model.data.scripts.seed_config import (
    RANDOM_SEED,
    TOTAL_SAMPLES,
    INTENT_RATIOS,
    TIME_PATTERN_RATIOS,
    TARGET_TAG_RATIOS,
    DEVICES,
    ROOMS,
    FLOORS,
    AREAS,
    ATTRIBUTES,
    ACTIONS,
    TIME_INTERVALS,
    TIME_POINTS,
    TIME_WINDOWS,
    TARGET_TEMPLATES,
    TEMPLATES
)


# %% 2. CẤU HÌNH ĐƯỜNG DẪN

ROOT = Path(__file__).resolve().parents[1]

OUTPUT = ROOT / "dataset" / "raw" / "smarthome_seed.jsonl"

MAX_ATTEMPTS = 100

MARKER_PATTERN = re.compile(r"\[\[(D|S):" r"(?:(DURATION|SCHEDULED_DELAY|" r"SCHEDULED_START_AT|SCHEDULED_END_AT):)?" r"([^\[\]]+)\]\]")


# %% 3. PHÂN BỔ SỐ LƯỢNG MẪU

def allocate_samples(total: int, ratios: dict) -> dict:
    allocation = {}
    for key, ratio in ratios.items():
        allocation[key] = int(total * ratio)

    # Xử lý số mẫu còn thiếu do làm tròn
    remaining = total - sum(allocation.values())
    keys = sorted(ratios, key=lambda key: total * ratios[key] - allocation[key], reverse=True)
    for index in range(remaining):
        key = keys[index % len(keys)]
        allocation[key] += 1

    return allocation


# %% 4. SINH ĐỐI TƯỢNG THIẾT BỊ

def generate_target() -> str:
    # Chọn số lượng TAG theo tỷ lệ
    num_tags = random.choices(list(TARGET_TAG_RATIOS.keys()), weights=list(TARGET_TAG_RATIOS.values()), k=1)[0]

    # Lọc template theo số lượng TAG
    candidates = []
    for template in TARGET_TEMPLATES:
        if template.count("[[D:") == num_tags:
            candidates.append(template)
    if not candidates:
        raise ValueError(f"Không có target template chứa {num_tags} TAG")

    # Chọn một template đối tượng
    template = random.choice(candidates)

    # Random giá trị cho từng placeholder
    values = {
        "device": random.choice(DEVICES),
        "room": random.choice(ROOMS),
        "floor": random.choice(FLOORS),
        "area": random.choice(AREAS),
        "attribute": random.choice(ATTRIBUTES),
    }
    target = template.format(**values)

    return target


# %% 5. THAY THẾ PLACEHOLDER TRONG TEMPLATE

def render_template(intent: str, template: str) -> str:
    values = {}

    # Sinh đối tượng thứ nhất
    if "{target}" in template:
        values["target"] = generate_target()

    # Sinh đối tượng thứ hai
    if "{target2}" in template:
        values["target2"] = generate_target()

    # Sinh động từ hành động
    if "{action}" in template:
        values["action"] = random.choice(ACTIONS[intent])

    # Sinh khoảng thời gian duy trì
    if "{duration}" in template:
        values["duration"] = random.choice(TIME_INTERVALS)

    # Sinh khoảng thời gian chờ
    if "{delay}" in template:
        values["delay"] = random.choice(TIME_INTERVALS)

    # Nếu có đồng thời START_AT và END_AT
    # thì lấy cặp thời gian hợp lệ
    if "{start_at}" in template and "{end_at}" in template:
        start_at, end_at = random.choice(TIME_WINDOWS)
        values["start_at"] = start_at
        values["end_at"] = end_at
    else:
        if "{start_at}" in template:
            values["start_at"] = random.choice(TIME_POINTS)
        if "{end_at}" in template:
            values["end_at"] = random.choice(TIME_POINTS)
    rendered = template.format(**values)

    return rendered


# %% 6. TRÍCH XUẤT ENTITY VÀ CHARACTER OFFSET

def extract_entities(rendered: str):
    rendered = unicodedata.normalize("NFC", rendered)
    text = ""
    device_entities = []
    schedule_entities = []
    cursor = 0

    # Duyệt từng marker trong câu
    for match in MARKER_PATTERN.finditer(rendered):
        # Ghép phần văn bản trước marker
        before = rendered[cursor:match.start()]
        text += before

        # Lấy thông tin entity
        marker_type = match.group(1)
        schedule_type = match.group(2)
        entity_text = match.group(3)

        # Tính character offset
        start = len(text)
        end = start + len(entity_text)

        # Tạo entity
        entity = {
            "type": None,
            "text": entity_text,
            "start": start,
            "end": end
        }

        # Entity thuộc Tag Head
        if marker_type == "D":
            if schedule_type is not None:
                raise ValueError("Device marker không hợp lệ")
            entity["type"] = "TAG"
            device_entities.append(entity)

        # Entity thuộc Time Head
        elif marker_type == "S":
            if schedule_type is None:
                raise ValueError("Schedule marker thiếu loại nhãn")
            entity["type"] = schedule_type
            schedule_entities.append(entity)

        # Ghép nội dung entity vào câu sạch
        text += entity_text

        # Cập nhật vị trí đang đọc
        cursor = match.end()

    # Ghép phần còn lại của câu
    text += rendered[cursor:]

    # Kiểm tra marker chưa được xử lý
    if "[[" in text or "]]" in text:
        raise ValueError(f"Marker không hợp lệ: {rendered}")

    return text, device_entities, schedule_entities


# %% 7. SINH MỘT MẪU DATASET

def generate_sample(template_item: tuple) -> dict:
    intent, template_group, template = template_item

    # Thay thế placeholder
    rendered = render_template(intent, template)

    # Trích xuất entity
    text, device_entities, schedule_entities = extract_entities(rendered)

    # Kiểm tra character offset
    for entity in device_entities + schedule_entities:
        start = entity["start"]
        end = entity["end"]
        if text[start:end] != entity["text"]:
            raise ValueError(f"Character offset không hợp lệ: {entity}")
    sample = {
        "text": text,
        "intent": intent,
        "device_entities": device_entities,
        "schedule_entities": schedule_entities,
        "template_group": template_group
    }

    return sample


# %% 8. CHUẨN HÓA TEXT ĐỂ KIỂM TRA TRÙNG

def normalize_text(text: str) -> str:
    text = unicodedata.normalize("NFC", text)
    text = text.lower()
    text = " ".join(text.split())

    return text


# %% 9. SINH DỮ LIỆU CHO MỘT NHÓM TEMPLATE

def generate_group(templates: list, num_samples: int, dataset: list, used_texts: set):
    if num_samples == 0:
        return
    if not templates:
        raise ValueError("Không tìm thấy template phù hợp")

    # Sử dụng bản sao để không thay đổi TEMPLATES gốc
    active_templates = templates.copy()
    random.shuffle(active_templates)
    generated = 0
    template_index = 0
    while generated < num_samples:
        # Kiểm tra còn template có thể sử dụng không
        if not active_templates:
            raise RuntimeError(f"Không thể sinh đủ {num_samples} mẫu. Đã sinh được {generated} mẫu.")

        # Chọn template theo thứ tự luân phiên
        template_index %= len(active_templates)
        template_item = active_templates[template_index]
        success = False

        # Thử sinh một câu không trùng
        for attempt in range(MAX_ATTEMPTS):
            sample = generate_sample(template_item)
            text_key = normalize_text(sample["text"])
            if text_key in used_texts:
                continue

            # Lưu mẫu hợp lệ
            used_texts.add(text_key)
            dataset.append(sample)
            generated += 1
            success = True
            break
        if success:
            # Chuyển sang template tiếp theo
            template_index += 1
        else:
            # Template đã thất bại quá nhiều lần
            # thì loại khỏi danh sách đang sử dụng
            active_templates.pop(template_index)


# %% 10. SINH TOÀN BỘ DATASET

def build_dataset(total_samples: int) -> list:
    random.seed(RANDOM_SEED)
    dataset = []
    used_texts = set()

    # Phân bổ số lượng mẫu theo Intent
    intent_allocation = allocate_samples(total_samples, INTENT_RATIOS)
    for intent, num_samples in intent_allocation.items():
        print(f"\n===== {intent} =====")
        print(f"Số mẫu cần sinh: {num_samples}")

        # Lọc tất cả template của Intent hiện tại
        intent_templates = []
        for item in TEMPLATES:
            if item[0] == intent:
                intent_templates.append(item)

        # TURN_ON và TURN_OFF cần phân bổ
        # thêm theo dạng thời gian
        if intent in ["TURN_ON", "TURN_OFF"]:
            time_allocation = allocate_samples(num_samples, TIME_PATTERN_RATIOS)
            if intent == "TURN_ON":
                prefix = "on"
            else:
                prefix = "off"
            for time_pattern, count in time_allocation.items():
                group_name = f"{prefix}_{time_pattern}"
                group_templates = []

                # Lọc đúng nhóm thời gian
                for item in intent_templates:
                    template_group = item[1]

                    # Ví dụ:
                    # on_delay_duration_01
                    # -> on_delay_duration
                    family = template_group.rsplit("_", 1)[0]
                    if family == group_name:
                        group_templates.append(item)
                generate_group(templates=group_templates, num_samples=count, dataset=dataset, used_texts=used_texts)
                print(f"{time_pattern}: {count} mẫu")

        # Các Intent còn lại
        else:
            generate_group(templates=intent_templates, num_samples=num_samples, dataset=dataset, used_texts=used_texts)
            print(f"Đã sinh {num_samples} mẫu")

    # Xáo trộn toàn bộ Dataset
    random.shuffle(dataset)

    # Tạo ID cho từng mẫu
    for index, sample in enumerate(dataset, start=1):
        sample["id"] = f"ex_{index:06d}"

    return dataset


# %% 11. LƯU DATASET

def save_dataset(dataset: list, output: Path):
    output.parent.mkdir(parents=True, exist_ok=True)

    # Ghi vào file tạm trước
    temp_output = output.with_suffix(".tmp")
    with open(temp_output, "w", encoding="utf-8") as file:
        for sample in dataset:
            line = json.dumps(sample, ensure_ascii=False)
            file.write(line + "\n")

    # Thay thế file cũ sau khi ghi thành công
    temp_output.replace(output)
    print(f"\nĐã lưu Dataset vào: {output}")


# %% 12. THỐNG KÊ DATASET

def print_statistics(dataset: list):
    intent_counts = Counter()
    tag_counts = Counter()
    time_counts = Counter()
    template_counts = Counter()
    total_tags = 0
    total_time_entities = 0

    # Thống kê từng mẫu
    for sample in dataset:
        # Thống kê Intent
        intent_counts[sample["intent"]] += 1

        # Thống kê số TAG trong câu
        num_tags = len(sample["device_entities"])
        tag_counts[num_tags] += 1
        total_tags += num_tags

        # Thống kê Time Entity
        for entity in sample["schedule_entities"]:
            time_counts[entity["type"]] += 1
            total_time_entities += 1

        # Thống kê template
        template_counts[sample["template_group"]] += 1
    print("\n===== DATASET STATISTICS =====")
    print(f"Tổng số mẫu: {len(dataset)}")
    print(f"Tổng số TAG: {total_tags}")
    print(f"Tổng số Time Entity: {total_time_entities}")
    print(f"Số template được sử dụng: {len(template_counts)}/{len(TEMPLATES)}")

    # In phân bố Intent
    print("\n--- INTENT DISTRIBUTION ---")
    for intent, count in intent_counts.items():
        ratio = count / len(dataset) * 100
        print(f"{intent}: {count} ({ratio:.2f}%)")

    # In phân bố số lượng TAG
    print("\n--- TAG COUNT DISTRIBUTION ---")
    for num_tags, count in sorted(tag_counts.items()):
        ratio = count / len(dataset) * 100
        print(f"{num_tags} TAG: {count} ({ratio:.2f}%)")

    # In phân bố Time Entity
    print("\n--- TIME ENTITY DISTRIBUTION ---")
    for time_type, count in time_counts.items():
        print(f"{time_type}: {count}")


# %% 13. MAIN

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--num-samples", type=int, default=TOTAL_SAMPLES)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    if args.num_samples <= 0:
        raise ValueError("Số lượng mẫu phải lớn hơn 0")

    # Sinh Dataset
    dataset = build_dataset(args.num_samples)

    # Kiểm tra số lượng
    if len(dataset) != args.num_samples:
        raise RuntimeError("Số lượng mẫu sinh ra không chính xác")

    # Lưu Dataset
    save_dataset(dataset, args.output)

    # In thống kê
    print_statistics(dataset)
    print("\n===== BUILD DATASET COMPLETED =====")

if __name__ == "__main__":
    main()

# ===== TURN_ON =====
# Số mẫu cần sinh: 3000
# now: 900 mẫu
# duration: 450 mẫu
# delay: 450 mẫu
# start: 450 mẫu
# end: 300 mẫu
# delay_duration: 150 mẫu
# start_duration: 150 mẫu
# start_end: 150 mẫu

# ===== TURN_OFF =====
# Số mẫu cần sinh: 3000
# now: 900 mẫu
# duration: 450 mẫu
# delay: 450 mẫu
# start: 450 mẫu
# end: 300 mẫu
# delay_duration: 150 mẫu
# start_duration: 150 mẫu
# start_end: 150 mẫu

# ===== CANCEL_SCHEDULE =====
# Số mẫu cần sinh: 1000
# Đã sinh 1000 mẫu

# ===== QUERY_STATUS =====
# Số mẫu cần sinh: 1000
# Đã sinh 1000 mẫu

# ===== NO_ACTION =====
# Số mẫu cần sinh: 1000
# Đã sinh 1000 mẫu

# ===== UNKNOWN =====
# Số mẫu cần sinh: 1000
# Đã sinh 1000 mẫu

# Đã lưu Dataset vào: D:\5_team_and_personal_project\6_NLP_Doan\NLP-Server\dataset\data\raw\smarthome_seed.jsonl

# ===== DATASET STATISTICS =====
# Tổng số mẫu: 10000
# Tổng số TAG: 23016
# Tổng số Time Entity: 5553
# Số template được sử dụng: 206/206

# --- INTENT DISTRIBUTION ---
# TURN_OFF: 3000 (30.00%)
# CANCEL_SCHEDULE: 1000 (10.00%)
# QUERY_STATUS: 1000 (10.00%)
# TURN_ON: 3000 (30.00%)
# UNKNOWN: 1000 (10.00%)
# NO_ACTION: 1000 (10.00%)

# --- TAG COUNT DISTRIBUTION ---
# 0 TAG: 30 (0.30%)
# 1 TAG: 2166 (21.66%)
# 2 TAG: 3991 (39.91%)
# 3 TAG: 2601 (26.01%)
# 4 TAG: 1072 (10.72%)
# 5 TAG: 79 (0.79%)
# 6 TAG: 47 (0.47%)
# 7 TAG: 12 (0.12%)
# 8 TAG: 2 (0.02%)

# --- TIME ENTITY DISTRIBUTION ---
# SCHEDULED_START_AT: 1677
# DURATION: 1550
# SCHEDULED_DELAY: 1376
# SCHEDULED_END_AT: 950

# ===== BUILD DATASET COMPLETED =====
