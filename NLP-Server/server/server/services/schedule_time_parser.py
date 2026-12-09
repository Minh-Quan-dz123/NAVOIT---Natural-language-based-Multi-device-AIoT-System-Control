import re
import unicodedata

from datetime import datetime, timedelta, timezone
from fastapi import HTTPException

from server.server.services.schedule_time_dictionary import (
    DURATION_MAP,
    NUMBER_MAP,
    UNIT_MAP,
    UNIT_SECONDS,
)

# Múi giờ Việt Nam
VN_TZ = timezone(timedelta(hours=7))


def invalid(message: str):
    raise HTTPException(
        status_code=422,
        detail={
            "state": "failed",
            "message": message,
        }
    )

def normalize_duration(text: str) -> str:

    # Chuẩn hóa văn bản
    value = normalize_text(text)

    # Loại bỏ các từ chỉ thời lượng, độ trễ
    value = re.sub(r"^(sau|trong)\s+", "", value)
    value = re.sub(r"\s+nữa$", "", value)

    # Ưu tiên tra cứu từ điển
    if value in DURATION_MAP:
        return DURATION_MAP[value]

    # Nếu không có trong từ điển thì phân tích số và đơn vị
    number_pattern = "|".join(
        sorted(NUMBER_MAP, key=len, reverse=True)
    )

    unit_pattern = "|".join(
        sorted(UNIT_MAP, key=len, reverse=True)
    )

    pattern = rf"(\d+|{number_pattern})\s*({unit_pattern})"

    total_seconds = 0

    while value:

        match = re.match(pattern, value)

        if match is None:
            invalid(f"Không hiểu thời lượng: {text}")

        number_text, unit_text = match.groups()

        # Chuyển số dạng chữ thành số nguyên
        if number_text.isdecimal():
            number = int(number_text)
        else:
            number = NUMBER_MAP[number_text]

        # Chuẩn hóa đơn vị
        unit = UNIT_MAP[unit_text]

        # Cộng thời lượng
        total_seconds += number * UNIT_SECONDS[unit]

        # Loại bỏ phần văn bản đã xử lý
        value = value[match.end():].strip()

    # Chuyển về HH:MM:SS
    hours, remainder = divmod(total_seconds, 3600)
    minutes, seconds = divmod(remainder, 60)

    return f"{hours:02d}:{minutes:02d}:{seconds:02d}"


# 1. ĐỔI "10 PHÚT" THÀNH 600 GIÂY
def parse_seconds(text: str) -> int:

    # Chuẩn hóa về HH:MM:SS
    normalized = normalize_duration(text)

    hours, minutes, seconds = normalized.split(":")

    # Chuyển thành số giây
    total_seconds = (
        int(hours) * 3600
        + int(minutes) * 60
        + int(seconds)
    )

    # Kiểm tra tính hợp lệ
    if total_seconds <= 0 or total_seconds > 2147483647:
        invalid("Thời lượng không hợp lệ.")

    return total_seconds


# 2. ĐỔI "NGÀY MAI LÚC 07:30" THÀNH UNIX TIMESTAMP
# ==================================================
# 2. CHUẨN HÓA THỜI ĐIỂM
# ==================================================

# Chuẩn hóa Unicode, chữ hoa và khoảng trắng
def normalize_text(text: str) -> str:

    text = unicodedata.normalize("NFC", text)

    return " ".join(text.casefold().split())


# Chuyển số dạng chữ hoặc dạng số thành int
def parse_number(text: str) -> int:

    if text.isdecimal():
        return int(text)

    if text in NUMBER_MAP:
        return NUMBER_MAP[text]

    invalid(f"Không hiểu số: {text}")


# ==================================================
# 2.1. PHÂN TÍCH GIỜ VÀ PHÚT
# ==================================================

def parse_clock(value: str):

    # Dạng 21:20
    match = re.fullmatch(
        r"(\d{1,2}):(\d{2})",
        value
    )

    # Dạng 21h20, 7h, 7h30p
    if match is None:

        match = re.fullmatch(
            r"(\d{1,2})\s*h"
            r"(?:\s*(\d{1,2})(?:\s*(?:phút|p))?)?",
            value
        )

    # Dạng 7 giờ, 7 giờ 30, tám giờ rưỡi
    if match is None:

        match = re.fullmatch(
            r"(.+?)\s*giờ(?:\s+(.+))?",
            value
        )

    if match is None:
        invalid(f"Không hiểu giờ: {value}")

    hour_text, minute_text = match.groups()

    hour = parse_number(hour_text)
    minute = 0

    # Ví dụ: tám giờ rưỡi
    if minute_text == "rưỡi":

        minute = 30

    elif minute_text is not None:

        # Loại bỏ đơn vị phút nếu có
        minute_text = re.sub(
            r"\s*(?:phút|p)$",
            "",
            minute_text
        )

        minute = parse_number(minute_text)

    # Kiểm tra phạm vi giờ và phút
    if not 0 <= hour <= 23 or not 0 <= minute <= 59:

        invalid("Giờ hoặc phút không hợp lệ.")

    return hour, minute


# ==================================================
# 2.2. CHUYỂN GIỜ THEO BUỔI TRONG NGÀY
# ==================================================

def convert_hour(hour: int, period: str | None) -> int:

    # Không có thông tin buổi:
    # sử dụng định dạng 24 giờ
    if period is None:
        return hour

    # Ví dụ: 1 giờ trưa -> 13 giờ
    if period == "trưa" and hour == 1:

        hour = 13

    # Ví dụ: 9 giờ tối -> 21 giờ
    elif period in ("chiều", "tối") and 1 <= hour <= 11:

        hour += 12

    # Ví dụ:
    # 12 giờ đêm -> 0 giờ
    # 10 giờ đêm -> 22 giờ
    # 2 giờ đêm -> 2 giờ
    elif period == "đêm":

        if hour == 12:
            hour = 0

        elif 8 <= hour <= 11:
            hour += 12

    # Kiểm tra giờ có phù hợp với buổi không
    valid = {
        "sáng": 0 <= hour <= 11,
        "trưa": 11 <= hour <= 13,
        "chiều": 12 <= hour <= 18,
        "tối": 18 <= hour <= 23,
        "đêm": 0 <= hour <= 5 or 20 <= hour <= 23,
    }

    if not valid[period]:

        invalid("Giờ không phù hợp với buổi trong ngày.")

    return hour


# ==================================================
# 2.3. CHUYỂN THÀNH UNIX TIMESTAMP
# ==================================================

def parse_datetime(
    text: str,
    now: datetime,
    reference: datetime | None = None
) -> int:

    value = normalize_text(text)

    # Mặc định là ngày hôm nay
    day = now.date()

    # ----------------------------------------------
    # B1. Xác định ngày
    # ----------------------------------------------

    day_pattern = r"\b(?:hôm nay|ngày mai|hôm sau|nay|mai)\b"

    days = re.findall(day_pattern, value)

    if len(days) > 1:

        invalid("Thông tin ngày bị trùng hoặc mâu thuẫn.")

    if days:

        day_text = days[0]

        if day_text in ("mai", "ngày mai"):

            day += timedelta(days=1)

        elif day_text == "hôm sau":

            if reference is not None:
                day = reference.date()

            day += timedelta(days=1)

        # Loại bỏ cụm từ chỉ ngày
        value = re.sub(day_pattern, " ", value)

    # ----------------------------------------------
    # B2. Xác định buổi trong ngày
    # ----------------------------------------------

    period_pattern = r"\b(?:sáng|trưa|chiều|tối|đêm)\b"

    periods = re.findall(period_pattern, value)

    if len(periods) > 1:

        invalid("Thông tin buổi trong ngày bị trùng.")

    period = periods[0] if periods else None

    # Loại bỏ từ chỉ buổi
    value = re.sub(period_pattern, " ", value)

    value = " ".join(value.split())

    # Loại bỏ từ "vào", "lúc"
    value = re.sub(
        r"^(?:vào\s+)?(?:lúc\s+)?",
        "",
        value
    )

    # ----------------------------------------------
    # B3. Xác định giờ và phút
    # ----------------------------------------------

    hour, minute = parse_clock(value)

    hour = convert_hour(hour, period)

    # ----------------------------------------------
    # B4. Tạo thời điểm
    # ----------------------------------------------

    scheduled = datetime(
        day.year,
        day.month,
        day.day,
        hour,
        minute,
        tzinfo=VN_TZ
    )

    # ----------------------------------------------
    # B5. Chuyển thành Unix timestamp
    # ----------------------------------------------

    timestamp = int(scheduled.timestamp())

    if timestamp <= int(now.timestamp()) + 15:

        invalid(
            "Thời điểm đã qua hoặc quá gần hiện tại."
        )

    return timestamp


# Giữ lại hàm cũ để tương thích với code hiện tại
def parse_start_at(text: str) -> int:

    return parse_datetime(
        text,
        datetime.now(VN_TZ)
    )


# ==================================================
# 3. CHUẨN HÓA VÀ KIỂM TRA TIME ENTITIES
# ==================================================

def parse_schedule_times(
    entities: list,
    now: datetime | None = None
) -> dict:

    # Chỉ lấy thời gian hiện tại một lần
    if now is None:

        now = datetime.now(VN_TZ)

    elif now.tzinfo is None or now.utcoffset() is None:

        raise ValueError("now phải có múi giờ.")

    else:

        now = now.astimezone(VN_TZ)

    result = {
        "scheduledDelay": None,
        "duration": None,
        "scheduledStartAt": None,
        "scheduledEndAt": None,
    }

    # ----------------------------------------------
    # B1. Thu thập các entity
    # ----------------------------------------------

    texts = {}

    valid_types = {
        "SCHEDULED_DELAY",
        "DURATION",
        "SCHEDULED_START_AT",
        "SCHEDULED_END_AT",
    }

    for entity in entities:

        if entity.type not in valid_types:

            invalid(
                f"Không hỗ trợ loại thời gian: {entity.type}"
            )

        if entity.type in texts:

            invalid("Thông tin thời gian bị trùng lặp.")

        texts[entity.type] = entity.text

    # ----------------------------------------------
    # B2. Kiểm tra tổ hợp tham số
    # ----------------------------------------------

    if not texts:

        invalid("Không tìm thấy thông tin thời gian.")

    if (
        "SCHEDULED_DELAY" in texts
        and "SCHEDULED_START_AT" in texts
    ):

        invalid(
            "Không dùng đồng thời Delay và StartAt."
        )

    if (
        "DURATION" in texts
        and "SCHEDULED_END_AT" in texts
    ):

        invalid(
            "Không dùng đồng thời Duration và EndAt."
        )

    # ----------------------------------------------
    # B3. Xử lý Delay và Duration
    # ----------------------------------------------

    if "SCHEDULED_DELAY" in texts:

        result["scheduledDelay"] = parse_seconds(
            texts["SCHEDULED_DELAY"]
        )

    if "DURATION" in texts:

        result["duration"] = parse_seconds(
            texts["DURATION"]
        )

    # ----------------------------------------------
    # B4. Xử lý StartAt
    # ----------------------------------------------

    if "SCHEDULED_START_AT" in texts:

        result["scheduledStartAt"] = parse_datetime(
            texts["SCHEDULED_START_AT"],
            now
        )

    # ----------------------------------------------
    # B5. Tính thời điểm bắt đầu dự kiến
    # ----------------------------------------------

    start = result["scheduledStartAt"]

    if start is None:

        start = int(now.timestamp())

        start += result["scheduledDelay"] or 0

    # ----------------------------------------------
    # B6. Xử lý EndAt
    # ----------------------------------------------

    if "SCHEDULED_END_AT" in texts:

        reference = datetime.fromtimestamp(
            start,
            VN_TZ
        )

        end = parse_datetime(
            texts["SCHEDULED_END_AT"],
            now,
            reference
        )

        if end <= start:

            invalid(
                "Thời điểm kết thúc phải sau "
                "thời điểm bắt đầu."
            )

        result["scheduledEndAt"] = end

    return result