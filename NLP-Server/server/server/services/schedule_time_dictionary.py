# ==================================================
# 1. TỪ ĐIỂN ÁNH XẠ SỐ
# ==================================================

NUMBER_MAP = {
    "không": 0,
    "một": 1,
    "hai": 2,
    "ba": 3,
    "bốn": 4,
    "tư": 4,
    "năm": 5,
    "lăm": 5,
    "sáu": 6,
    "bảy": 7,
    "bẩy": 7,
    "tám": 8,
    "chín": 9,
    "mười": 10,
}

DIGIT_NAMES = [
    "không",
    "một",
    "hai",
    "ba",
    "bốn",
    "năm",
    "sáu",
    "bảy",
    "tám",
    "chín"
]

# Sinh các số từ 11 đến 99
for number in range(11, 100):

    tens = number // 10
    units = number % 10

    if tens == 1:
        prefix = "mười"
    else:
        prefix = DIGIT_NAMES[tens] + " mươi"

    if units == 0:
        NUMBER_MAP[prefix] = number

    else:
        NUMBER_MAP[prefix + " " + DIGIT_NAMES[units]] = number

        # Ví dụ: hai mươi mốt
        if units == 1 and tens > 1:
            NUMBER_MAP[prefix + " mốt"] = number

        # Ví dụ: hai mươi tư
        if units == 4:
            NUMBER_MAP[prefix + " tư"] = number

        # Ví dụ: hai mươi lăm
        if units == 5:
            NUMBER_MAP[prefix + " lăm"] = number

        # Cách nói rút gọn: hai mốt, ba lăm...
        if tens > 1:
            short_prefix = DIGIT_NAMES[tens]

            NUMBER_MAP[
                short_prefix + " " + DIGIT_NAMES[units]
            ] = number

            if units == 1:
                NUMBER_MAP[short_prefix + " mốt"] = number

            if units == 4:
                NUMBER_MAP[short_prefix + " tư"] = number

            if units == 5:
                NUMBER_MAP[short_prefix + " lăm"] = number


# Sinh các số từ 100 đến 999
small_numbers = NUMBER_MAP.copy()

for hundreds in range(1, 10):

    prefix = DIGIT_NAMES[hundreds] + " trăm"
    NUMBER_MAP[prefix] = hundreds * 100

    for number_text, number in small_numbers.items():

        if number == 0:
            continue

        total = hundreds * 100 + number

        if number < 10:
            NUMBER_MAP[prefix + " linh " + number_text] = total
            NUMBER_MAP[prefix + " lẻ " + number_text] = total

        else:
            NUMBER_MAP[prefix + " " + number_text] = total


# Một số số lớn thường gặp
NUMBER_MAP.update({
    "một nghìn": 1000,
    "một ngàn": 1000,
    "hai nghìn": 2000,
    "hai ngàn": 2000,
    "ba nghìn": 3000,
    "ba ngàn": 3000,
    "năm nghìn": 5000,
    "năm ngàn": 5000,
    "mười nghìn": 10000,
    "mười ngàn": 10000,
})


# ==================================================
# 2. TỪ ĐIỂN CHUẨN HÓA ĐƠN VỊ THỜI GIAN
# ==================================================

UNIT_MAP = {
    # Giây
    "giây": "giây",
    "seconds": "giây",
    "second": "giây",
    "secs": "giây",
    "sec": "giây",

    # Phút
    "phút": "phút",
    "minutes": "phút",
    "minute": "phút",
    "mins": "phút",
    "min": "phút",

    # Giờ
    "giờ": "giờ",
    "tiếng": "giờ",
    "hours": "giờ",
    "hour": "giờ",
    "hrs": "giờ",
    "hr": "giờ",

    # Ngày
    "ngày": "ngày",
    "days": "ngày",
    "day": "ngày",

    # Tuần
    "tuần": "tuần",
    "weeks": "tuần",
    "week": "tuần",

    # Viết tắt
    "ph": "phút",
    "s": "giây",
    "p": "phút",
    "m": "phút",
    "h": "giờ",
    "d": "ngày",
    "w": "tuần",
}


# ==================================================
# 3. HỆ SỐ CHUYỂN ĐỔI SANG GIÂY
# ==================================================

UNIT_SECONDS = {
    "giây": 1,
    "phút": 60,
    "giờ": 3600,
    "ngày": 86400,
    "tuần": 604800,
}


# ==================================================
# 4. HÀM CHUYỂN SỐ GIÂY SANG HH:MM:SS
# Dùng để xây dựng từ điển
# ==================================================

def seconds_to_hms(total_seconds: int) -> str:

    hours = total_seconds // 3600
    minutes = (total_seconds % 3600) // 60
    seconds = total_seconds % 60

    return f"{hours:02d}:{minutes:02d}:{seconds:02d}"


# ==================================================
# 5. TỪ ĐIỂN CÁC CỤM TỪ ĐẶC BIỆT
# ==================================================

DURATION_MAP = {

    # Phút
    "nửa phút": "00:00:30",
    "một phút rưỡi": "00:01:30",
    "một phút ba mươi giây": "00:01:30",

    # Giờ
    "nửa giờ": "00:30:00",
    "nửa tiếng": "00:30:00",
    "một nửa giờ": "00:30:00",
    "một nửa tiếng": "00:30:00",

    "một phần tư giờ": "00:15:00",
    "một phần tư tiếng": "00:15:00",
    "1/4 giờ": "00:15:00",
    "1/4 tiếng": "00:15:00",

    "1/2 giờ": "00:30:00",
    "1/2 tiếng": "00:30:00",

    "ba phần tư giờ": "00:45:00",
    "ba phần tư tiếng": "00:45:00",
    "3/4 giờ": "00:45:00",
    "3/4 tiếng": "00:45:00",

    "một tiếng đồng hồ": "01:00:00",
    "một giờ đồng hồ": "01:00:00",
    "nửa tiếng đồng hồ": "00:30:00",
    "nửa giờ đồng hồ": "00:30:00",

    # Ngày
    "nửa ngày": "12:00:00",
    "một nửa ngày": "12:00:00",
    "1/2 ngày": "12:00:00",
    "1/4 ngày": "06:00:00",
    "3/4 ngày": "18:00:00",
    "một phần tư ngày": "06:00:00",
    "ba phần tư ngày": "18:00:00",

    # Tuần
    "nửa tuần": "84:00:00",
    "một nửa tuần": "84:00:00",
    "1/2 tuần": "84:00:00",
    "1/4 tuần": "42:00:00",
    "3/4 tuần": "126:00:00",
}


# ==================================================
# 6. TỰ ĐỘNG SINH THỜI LƯỢNG DẠNG SỐ
# ==================================================

# Ví dụ:
# 30 phút, 30p, 30 phút...
# 150 giây, 150s...
# 24 giờ, 24h...
# 7 ngày, 7d...

for number in range(1, 1001):

    for unit, normalized_unit in UNIT_MAP.items():

        total_seconds = number * UNIT_SECONDS[normalized_unit]

        normalized_time = seconds_to_hms(total_seconds)

        # Có khoảng trắng: 30 phút
        DURATION_MAP[f"{number} {unit}"] = normalized_time

        # Không có khoảng trắng: 30phút, 30p
        DURATION_MAP[f"{number}{unit}"] = normalized_time


# ==================================================
# 7. TỰ ĐỘNG SINH THỜI LƯỢNG BẰNG CHỮ
# ==================================================

for number_text, number in NUMBER_MAP.items():

    if number <= 0:
        continue

    for unit in ["giây", "phút", "giờ", "tiếng", "ngày", "tuần"]:

        normalized_unit = UNIT_MAP[unit]

        total_seconds = number * UNIT_SECONDS[normalized_unit]

        DURATION_MAP[
            f"{number_text} {unit}"
        ] = seconds_to_hms(total_seconds)


# ==================================================
# 8. CÁC TRƯỜNG HỢP CÓ TỪ "RƯỠI"
# ==================================================

# Ví dụ:
# 1 tiếng rưỡi
# 2 giờ rưỡi
# hai phút rưỡi
# ba ngày rưỡi

HALF_UNIT_SECONDS = {
    "phút": 30,
    "giờ": 1800,
    "tiếng": 1800,
    "ngày": 43200,
    "tuần": 302400,
}

for number in range(1, 101):

    for unit, half_seconds in HALF_UNIT_SECONDS.items():

        normalized_unit = UNIT_MAP[unit]

        total_seconds = (
            number * UNIT_SECONDS[normalized_unit]
            + half_seconds
        )

        normalized_time = seconds_to_hms(total_seconds)

        DURATION_MAP[
            f"{number} {unit} rưỡi"
        ] = normalized_time

        DURATION_MAP[
            f"{number} {unit} và nửa"
        ] = normalized_time

        DURATION_MAP[
            f"{number} {unit} và nửa {unit}"
        ] = normalized_time


# Tương tự nhưng số được viết bằng chữ
for number_text, number in NUMBER_MAP.items():

    if number <= 0 or number > 100:
        continue

    for unit, half_seconds in HALF_UNIT_SECONDS.items():

        normalized_unit = UNIT_MAP[unit]

        total_seconds = (
            number * UNIT_SECONDS[normalized_unit]
            + half_seconds
        )

        normalized_time = seconds_to_hms(total_seconds)

        DURATION_MAP[
            f"{number_text} {unit} rưỡi"
        ] = normalized_time

        DURATION_MAP[
            f"{number_text} {unit} và nửa"
        ] = normalized_time

        DURATION_MAP[
            f"{number_text} {unit} và nửa {unit}"
        ] = normalized_time


# ==================================================
# 9. CÁC TRƯỜNG HỢP SỐ THẬP PHÂN
# ==================================================

# Ví dụ:
# 0.5 giờ
# 1,5 tiếng
# 2.25 giờ
# 3,75 ngày

FRACTION_MAP = {
    "25": (1, 4),
    "5": (1, 2),
    "50": (1, 2),
    "75": (3, 4),
}

for number in range(0, 101):

    for unit in ["phút", "giờ", "tiếng", "ngày", "tuần"]:

        normalized_unit = UNIT_MAP[unit]
        unit_seconds = UNIT_SECONDS[normalized_unit]

        for fraction_text, fraction in FRACTION_MAP.items():

            numerator, denominator = fraction

            total_seconds = (
                number * unit_seconds
                + unit_seconds * numerator // denominator
            )

            normalized_time = seconds_to_hms(total_seconds)

            DURATION_MAP[
                f"{number}.{fraction_text} {unit}"
            ] = normalized_time

            DURATION_MAP[
                f"{number},{fraction_text} {unit}"
            ] = normalized_time


# ==================================================
# 10. GIỜ KẾT HỢP VỚI PHÚT
# ==================================================

# Ví dụ:
# 1 giờ 30 phút
# 1 tiếng 30 phút
# 1h30p
# 1h30
# 1 giờ 30
# 1 tiếng 30

for hours in range(1, 49):

    for minutes in range(0, 60):

        total_seconds = hours * 3600 + minutes * 60

        normalized_time = seconds_to_hms(total_seconds)

        DURATION_MAP[
            f"{hours} giờ {minutes} phút"
        ] = normalized_time

        DURATION_MAP[
            f"{hours} tiếng {minutes} phút"
        ] = normalized_time

        DURATION_MAP[
            f"{hours} giờ {minutes}"
        ] = normalized_time

        DURATION_MAP[
            f"{hours} tiếng {minutes}"
        ] = normalized_time

        DURATION_MAP[
            f"{hours}h{minutes}p"
        ] = normalized_time

        DURATION_MAP[
            f"{hours}h{minutes}m"
        ] = normalized_time

        DURATION_MAP[
            f"{hours}h{minutes:02d}"
        ] = normalized_time

        DURATION_MAP[
            f"{hours}h{minutes}"
        ] = normalized_time

        DURATION_MAP[
            f"{hours} giờ và {minutes} phút"
        ] = normalized_time

        DURATION_MAP[
            f"{hours} tiếng và {minutes} phút"
        ] = normalized_time


# ==================================================
# 11. PHÚT KẾT HỢP VỚI GIÂY
# ==================================================

for minutes in range(1, 61):

    for seconds in range(0, 60):

        total_seconds = minutes * 60 + seconds

        normalized_time = seconds_to_hms(total_seconds)

        DURATION_MAP[
            f"{minutes} phút {seconds} giây"
        ] = normalized_time

        DURATION_MAP[
            f"{minutes}p{seconds}s"
        ] = normalized_time

        DURATION_MAP[
            f"{minutes}m{seconds}s"
        ] = normalized_time

        DURATION_MAP[
            f"{minutes} phút và {seconds} giây"
        ] = normalized_time


# ==================================================
# 12. CÁC CÁCH DIỄN ĐẠT CÓ "ĐỒNG HỒ"
# ==================================================

for number in range(1, 101):

    normalized_time = seconds_to_hms(number * 3600)

    DURATION_MAP[
        f"{number} giờ đồng hồ"
    ] = normalized_time

    DURATION_MAP[
        f"{number} tiếng đồng hồ"
    ] = normalized_time


for number_text, number in NUMBER_MAP.items():

    if number <= 0 or number > 100:
        continue

    normalized_time = seconds_to_hms(number * 3600)

    DURATION_MAP[
        f"{number_text} giờ đồng hồ"
    ] = normalized_time

    DURATION_MAP[
        f"{number_text} tiếng đồng hồ"
    ] = normalized_time