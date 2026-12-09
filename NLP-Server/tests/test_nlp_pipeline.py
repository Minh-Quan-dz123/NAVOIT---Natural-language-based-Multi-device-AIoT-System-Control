
import json
import time
import traceback

from datetime import datetime
from fastapi import HTTPException

from tests.test_predictor import create_predictor

from server.server.services.schedule_time_parser import (
    VN_TZ,
    parse_schedule_times,
)

from server.server.services.device_resolver import (
    resolve_device,
    matches_tag,
)

DEVICE_CATALOG = [
    {
        "deviceId": 1,
        "deviceName": "Đèn phòng khách",
        "deviceType": "light",
        "microcontrollerId": 1,
        "gpio": 25,
        "tagGroups": [
            ["đèn", "bóng đèn"],
            ["phòng khách"],
            ["tầng 1"]
        ]
    },
    {
        "deviceId": 2,
        "deviceName": "Đèn phòng ngủ",
        "deviceType": "light",
        "microcontrollerId": 1,
        "gpio": 26,
        "tagGroups": [
            ["đèn", "bóng đèn"],
            ["phòng ngủ"],
            ["tầng 2"]
        ]
    },
    {
        "deviceId": 3,
        "deviceName": "Quạt phòng khách",
        "deviceType": "fan",
        "microcontrollerId": 1,
        "gpio": 27,
        "tagGroups": [
            ["quạt"],
            ["phòng khách"],
            ["màu xanh"],
            ["tầng 1"]
        ]
    },
    {
        "deviceId": 4,
        "deviceName": "Quạt nhà bếp",
        "deviceType": "fan",
        "microcontrollerId": 2,
        "gpio": 25,
        "tagGroups": [
            ["quạt"],
            ["nhà bếp"],
            ["màu xanh"],
            ["hình tròn"],
            ["góc"],
            ["tầng 1"]
        ]
    },
    {
        "deviceId": 5,
        "deviceName": "Đèn học",
        "deviceType": "light",
        "microcontrollerId": 2,
        "gpio": 26,
        "tagGroups": [
            ["đèn", "đèn học", "đèn bàn"],
            ["phòng ngủ"],
            ["tầng 2"]
        ]
    }
]

# 1. HIỂN THỊ JSON
def print_json(data):

    print(
        json.dumps(
            data,
            ensure_ascii=False,
            indent=4
        )
    )


# 2. CHUYỂN KẾT QUẢ NLP THÀNH DỮ LIỆU ĐIỀU KHIỂN
def build_command(parsed, now):

    # B1. Kiểm tra Intent
    if parsed.intent not in (
        "TURN_ON",
        "TURN_OFF",
        "CANCEL_SCHEDULE"
    ):

        raise HTTPException(
            status_code=422,
            detail=f"Intent chưa hỗ trợ thực thi: "
                   f"{parsed.intent}"
        )

    # B2. Kiểm tra Device Tags
    if not parsed.deviceTags:

        raise HTTPException(
            status_code=422,
            detail="Không xác định được Tag thiết bị."
        )

    # B3. Chuẩn bị kết quả
    command = {
        "text": parsed.text,
        "intent": parsed.intent,
        "deviceTags": parsed.deviceTags,
        "operation": None,
        "detail": {
            "action": None,
            "scheduledDelay": None,
            "duration": None,
            "scheduledStartAt": None,
            "scheduledEndAt": None
        }
    }

    # B4. Xử lý lệnh hủy lịch
    if parsed.intent == "CANCEL_SCHEDULE":

        if parsed.timeEntities:

            raise HTTPException(
                status_code=422,
                detail="Lệnh hủy lịch không cần thời gian."
            )

        command["operation"] = "cancel_schedule"

        command["detail"]["action"] = "cancel_schedule"

        return command

    # B5. Xác định hành động bật/tắt
    if parsed.intent == "TURN_ON":

        command["detail"]["action"] = "on"

    else:

        command["detail"]["action"] = "off"

    # B6. Xử lý thông tin thời gian
    if parsed.timeEntities:

        time_data = parse_schedule_times(
            parsed.timeEntities,
            now=now
        )

        command["detail"].update(time_data)

        command["operation"] = "create_schedule"

    else:

        command["operation"] = "control_device"

    return command


# 3. HIỂN THỊ THỜI GIAN DỄ ĐỌC
def print_schedule(command, now):

    detail = command["detail"]

    if command["operation"] != "create_schedule":
        return

    # Thời điểm bắt đầu
    start = detail["scheduledStartAt"]

    if start is None:

        start = int(now.timestamp())

        start += detail["scheduledDelay"] or 0

    # Thời điểm kết thúc
    end = detail["scheduledEndAt"]

    if end is None and detail["duration"] is not None:

        end = start + detail["duration"]

    print("\n3. LICH HOAT DONG DU KIEN:")

    start_time = datetime.fromtimestamp(
        start,
        VN_TZ
    )

    print("   Bat dau:", start_time)
    print("   Hanh dong:", detail["action"])

    if end is not None:

        end_time = datetime.fromtimestamp(
            end,
            VN_TZ
        )

        print("   Ket thuc:", end_time)
        print("   Thoi luong:", end - start, "giay")

        if detail["action"] == "on":

            print("   Hanh dong ket thuc: off")

        else:

            print("   Hanh dong ket thuc: on")

    else:

        print("   Khong co thoi diem ket thuc.")


# 4. KIỂM THỬ MỘT CÂU LỆNH
def test_sentence(predictor, text):

    now = datetime.now(VN_TZ)

    start_time = time.perf_counter()

    # B1. Chạy PhoBERT
    parsed = predictor.predict(text)

    inference_time = time.perf_counter()

    print("\n" + "=" * 60)

    print("\n1. KET QUA PHOBERT:")

    print_json(parsed.model_dump())

    # B2. Xử lý kết quả NLP
    command = build_command(parsed, now)

    end_time = time.perf_counter()

    print("\n2. DU LIEU DIEU KHIEN:")

    print_json(command)

    # B3. Hiển thị lịch hoạt động
    print_schedule(command, now)

    # B4. Đo thời gian xử lý
    print("\n4. THOI GIAN XU LY:")

    print(
        f"   PhoBERT: "
        f"{(inference_time - start_time) * 1000:.2f} ms"
    )

    print(
        f"   Post-processing: "
        f"{(end_time - inference_time) * 1000:.2f} ms"
    )

    print(
        f"   Tong cong: "
        f"{(end_time - start_time) * 1000:.2f} ms"
    )

    print("=" * 60)


# 5. CHƯƠNG TRÌNH CHÍNH
def main():

    predictor = create_predictor()

    print("\nKIEM THU NLP PIPELINE")
    print("Khong gui lenh MQTT.")
    print("Nhap exit de thoat.")

    while True:

        text = input("\nNhap cau lenh: ").strip()

        if text.lower() == "exit":
            break

        if not text:
            continue

        try:

            test_sentence(predictor, text)

        except HTTPException as error:

            print("\nLENH BI TU CHOI")

            print("HTTP Status:", error.status_code)

            print("Nguyen nhan:", error.detail)

        except Exception:

            traceback.print_exc()


# 4. KIEM THU MOT CAU LENH
def test_sentence(predictor, text):

    now = datetime.now(VN_TZ)

    # B1. Chay PhoBERT
    start_time = time.perf_counter()

    parsed = predictor.predict(text)

    inference_time = time.perf_counter()

    print("\n" + "=" * 60)

    print("\n1. KET QUA PHOBERT:")

    print_json(parsed.model_dump())

    # B2. Xu ly Intent va Schedule
    processing_start = time.perf_counter()

    command = build_command(parsed, now)

    processing_end = time.perf_counter()

    # B3. Tim danh sach Device phu hop
    resolver_start = time.perf_counter()

    target_devices = resolve_device(
        DEVICE_CATALOG,
        parsed.deviceTags
    )

    resolver_end = time.perf_counter()

    # B4. Hien thi diem cua tat ca Device
    print("\n2. DIEM SO CUA CAC DEVICE:")

    for device in DEVICE_CATALOG:

        matched_tags = []

        for tag in parsed.deviceTags:

            if matches_tag(device, tag):

                matched_tags.append(tag)

        print(
            f"\n   Device ID: {device['deviceId']}"
        )

        print(
            f"   Ten: {device['deviceName']}"
        )

        print(
            f"   Score: {len(matched_tags)}"
        )

        print(
            f"   Tags khop: {matched_tags}"
        )

    # B5. Tao danh sach lenh dieu khien
    commands = []

    for device in target_devices:

        device_command = {
            "deviceId": device["deviceId"],
            "deviceName": device["deviceName"],
            "deviceType": device["deviceType"],
            "microcontrollerId":
                device["microcontrollerId"],
            "gpio": device["gpio"],
            "operation": command["operation"],
            "detail": command["detail"].copy()
        }

        commands.append(device_command)

    # B6. Hien thi ket qua
    print("\n3. DANH SACH DEVICE DUOC CHON:")

    print(
        f"   So luong Device: {len(target_devices)}"
    )

    for device in target_devices:

        print(
            f"   - {device['deviceName']}"
        )

    print("\n4. DANH SACH LENH DIEU KHIEN:")

    print_json(commands)

    # B7. Hien thi lich hoat dong
    print_schedule(command, now)

    # B8. Do thoi gian xu ly
    inference_ms = (
        inference_time - start_time
    ) * 1000

    processing_ms = (
        processing_end - processing_start
    ) * 1000

    resolver_ms = (
        resolver_end - resolver_start
    ) * 1000

    total_ms = (
        inference_ms
        + processing_ms
        + resolver_ms
    )

    print("\n5. THOI GIAN XU LY:")

    print(f"   PhoBERT: {inference_ms:.2f} ms")

    print(
        f"   Intent + Schedule: "
        f"{processing_ms:.2f} ms"
    )

    print(
        f"   Device Resolver: "
        f"{resolver_ms:.2f} ms"
    )

    print(
        f"   Tong 3 buoc: {total_ms:.2f} ms"
    )

    print("=" * 60)



if __name__ == "__main__":

    main()
