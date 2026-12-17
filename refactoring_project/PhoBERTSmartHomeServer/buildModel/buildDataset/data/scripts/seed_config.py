# %% 1. CẤU HÌNH SINH DATASET

RANDOM_SEED = 42

TOTAL_SAMPLES = 10000

INTENT_RATIOS = {
    "TURN_ON": 0.30,
    "TURN_OFF": 0.30,
    "CANCEL_SCHEDULE": 0.10,
    "QUERY_STATUS": 0.10,
    "NO_ACTION": 0.10,
    "UNKNOWN": 0.10,
}


# %% 2. DANH SÁCH THIẾT BỊ

DEVICES = [
    # Đèn
    "đèn",
    "bóng đèn",
    "đèn ngủ",
    "đèn học",
    "đèn cầu thang",
    "đèn trần",
    "đèn led",
    "đèn bàn",
    "đèn trang trí",

    # Quạt
    "quạt",
    "quạt trần",
    "quạt thông gió",
    "quạt đứng",
    "quạt hơi nước",
    "quạt treo tường",

    # Điều hòa
    "điều hòa",
    "máy lạnh",

    # Máy bơm
    "máy bơm",
    "máy bơm nước",

    # Thiết bị khác
    "máy lọc không khí",
    "máy lọc nước",
    "bình nóng lạnh",
    "bình nước nóng",
    "ổ cắm",
    "máy hút ẩm",
    "máy hút mùi",
]


# %% 3. DANH SÁCH VỊ TRÍ
ROOMS = [
    "phòng khách",
    "phòng ngủ",
    "phòng ngủ chính",
    "phòng con gái",
    "phòng con trai",
    "phòng tắm",
    "phòng vệ sinh",
    "phòng học",
    "phòng làm việc",
    "phòng ăn",
    "nhà bếp",
    "phòng bếp",
    "bếp",
    "phòng đọc sách",
    "phòng sinh hoạt chung",
    "phòng giặt",
]

FLOORS = [
    "tầng 1",
    "tầng 2",
    "tầng 3",
    "tầng 4",
    "tầng 5",
    "tầng 6",
    "tầng một",
    "tầng hai",
    "tầng ba",
    "tầng trệt",
    "tầng trên",
    "tầng dưới",
    "tầng hầm",
]

AREAS = [
    "hành lang",
    "cầu thang",
    "ban công",
    "bàn làm việc",
    "cửa sổ",
    "góc phòng",
    "trần nhà",
    "sân",
    "sân trước",
    "sân sau",
    "sân vườn",
    "vườn",
    "sân thượng",
    "gara",
    "nhà xe",
    "hiên nhà",
    "cổng",
    "cổng chính",
    "cửa trước",
    "cửa sau",
    "khu giặt phơi",
]


# %% 4. ĐẶC ĐIỂM THIẾT BỊ
ATTRIBUTES = [
    "số 1",
    "số 2",
    "số 3",
    "số 4",
    "bên trái",
    "bên phải",
    "phía trước",
    "phía sau",
    "ở giữa",
]


# %% 5. ĐỘNG TỪ CHỈ HÀNH ĐỘNG

ACTIONS = {
    "TURN_ON": [
        "bật",
        "mở",
        "kích hoạt",
        "khởi động",
    ],

    "TURN_OFF": [
        "tắt",
        "ngắt",
    ],
}


# %% 6. GIÁ TRỊ THỜI GIAN

# Dùng chung cho DURATION và SCHEDULED_DELAY.
# Model phải phân biệt nhãn dựa vào ngữ cảnh,
# không phải dựa vào giá trị thời gian.
TIME_INTERVALS = [
    "5 giây",
    "10 giây",
    "15 giây",
    "20 giây",
    "30 giây",
    "45 giây",

    "1 phút",
    "2 phút",
    "3 phút",
    "5 phút",
    "10 phút",
    "15 phút",
    "20 phút",
    "25 phút",
    "30 phút",
    "45 phút",
    "60 phút",
    "90 phút",

    "1 giờ",
    "2 giờ",
    "3 giờ",
    "4 giờ",
    "5 giờ",

    "một phút",
    "hai phút",
    "năm phút",
    "mười phút",
    "nửa tiếng",
    "một tiếng",
    "hai tiếng",
    "một tiếng rưỡi",
    "1 giờ 30 phút",
    "2 giờ 15 phút",
]


# Dùng chung cho SCHEDULED_START_AT
# và SCHEDULED_END_AT.

TIME_POINTS = [
    "5 giờ",
    "6 giờ",
    "7 giờ",
    "8 giờ",
    "9 giờ",
    "10 giờ",
    "11 giờ",
    "12 giờ",
    "13 giờ",
    "14 giờ",
    "15 giờ",
    "16 giờ",
    "17 giờ",
    "18 giờ",
    "19 giờ",
    "20 giờ",
    "21 giờ",
    "22 giờ",
    "23 giờ",

    "6 giờ 30",
    "7 giờ 15",
    "8 giờ 45",
    "12 giờ 30",
    "18 giờ 15",
    "20 giờ 30",
    "21 giờ 45",

    "6 giờ sáng",
    "7 giờ sáng",
    "12 giờ trưa",
    "2 giờ chiều",
    "5 giờ chiều",
    "7 giờ tối",
    "9 giờ tối",
    "11 giờ đêm",

    "6 giờ sáng mai",
    "7 giờ sáng mai",
    "8 giờ tối nay",
    "9 giờ tối nay",
    "10 giờ tối mai",

    "sáu giờ sáng",
    "bảy giờ tối",
    "tám giờ rưỡi",
    "mười giờ đêm",
]


# Các cặp thời gian đã đảm bảo
# thời điểm kết thúc nằm sau thời điểm bắt đầu.

TIME_WINDOWS = [
    ("6 giờ", "7 giờ"),
    ("7 giờ", "9 giờ"),
    ("8 giờ", "10 giờ"),
    ("10 giờ", "12 giờ"),
    ("12 giờ", "13 giờ"),
    ("13 giờ", "15 giờ"),
    ("15 giờ", "17 giờ"),
    ("18 giờ", "20 giờ"),
    ("19 giờ", "21 giờ"),
    ("20 giờ", "22 giờ"),
    ("21 giờ", "23 giờ"),

    ("6 giờ 30", "7 giờ 30"),
    ("8 giờ 15", "10 giờ 30"),
    ("18 giờ 30", "21 giờ 45"),

    ("6 giờ sáng mai", "8 giờ sáng mai"),
    ("7 giờ sáng mai", "9 giờ sáng mai"),
    ("7 giờ tối nay", "10 giờ tối nay"),
    ("10 giờ tối nay", "6 giờ sáng mai"),
]


# %% 7. ĐỊNH NGHĨA TEMPLATE

# Mỗi template có 3 thành phần:
#
# intent         : Nhãn Intent
# template_group : Nhóm mẫu câu
# template       : Nội dung mẫu câu
#
# {target}       : Thiết bị và các TAG đi kèm
# {action}       : Động từ bật/tắt
# {duration}     : Khoảng thời gian duy trì
# {delay}        : Khoảng thời gian chờ
# {start_at}     : Thời điểm bắt đầu
# {end_at}       : Thời điểm kết thúc
#
# [[D:...]]      : TAG
# [[S:TYPE:...]] : Time Entity

TEMPLATES = []


def add(intent, family, *templates):

    for index, template in enumerate(templates, start=1):
        group = f"{family}_{index:02d}"
        TEMPLATES.append((intent, group, template))


# %% 8. TEMPLATE MÔ TẢ ĐỐI TƯỢNG

# Các placeholder này được thay thế trước {target}.
# Mỗi thiết bị, vị trí, đặc điểm là một TAG riêng.

TARGET_TEMPLATES = [
    "[[D:{device}]]",
    "[[D:{device}]] [[D:{room}]]",
    "[[D:{device}]] ở [[D:{room}]]",
    "[[D:{device}]] tại [[D:{area}]]",
    "[[D:{device}]] [[D:{floor}]]",
    "[[D:{device}]] [[D:{room}]] [[D:{floor}]]",
    "[[D:{device}]] ở [[D:{room}]] trên [[D:{floor}]]",
    "[[D:{device}]] [[D:{attribute}]]",
    "[[D:{device}]] [[D:{attribute}]] ở [[D:{room}]]",
    "[[D:{device}]] [[D:{attribute}]] [[D:{room}]] [[D:{floor}]]",
    "[[D:{device}]] tại [[D:{area}]] [[D:{floor}]]",
]


# %% 9. INTENT TURN_ON

# 9.1. Bật ngay
add(
    "TURN_ON", "on_now",

    "{action} {target}",

    "hãy {action} {target}",

    "làm ơn {action} {target}",

    "{action} giúp tôi {target}",

    "{action} hộ mình {target} nhé",

    "cho mình bật {target} lên với",

    "{target} đang tắt bật lên giúp tôi",

    "phiền bạn {action} {target}",

    "giờ bật {target} đi",

    "mình muốn mở {target}",

    "có thể bật {target} giúp tôi không",

    "bật ngay {target} nhé",
)


# 9.2. Bật trong một khoảng thời gian
add(
    "TURN_ON", "on_duration",

    "{action} {target} trong [[S:DURATION:{duration}]]",

    "mở {target} khoảng [[S:DURATION:{duration}]] thôi",

    "bật {target} [[S:DURATION:{duration}]] rồi tự tắt",

    "cho {target} hoạt động trong [[S:DURATION:{duration}]]",

    "giữ {target} ở trạng thái bật trong [[S:DURATION:{duration}]]",

    "bật {target} lên trong vòng [[S:DURATION:{duration}]]",
)


# 9.3. Bật sau một khoảng thời gian
add(
    "TURN_ON", "on_delay",

    "sau [[S:SCHEDULED_DELAY:{delay}]] bật {target}",

    "[[S:SCHEDULED_DELAY:{delay}]] nữa mở {target}",

    "hẹn bật {target} sau [[S:SCHEDULED_DELAY:{delay}]]",

    "đợi [[S:SCHEDULED_DELAY:{delay}]] rồi bật {target}",

    "cho {target} bật lên sau [[S:SCHEDULED_DELAY:{delay}]]",

    "chờ thêm [[S:SCHEDULED_DELAY:{delay}]] hãy mở {target}",
)


# 9.4. Bật tại một thời điểm
add(
    "TURN_ON", "on_start",

    "lúc [[S:SCHEDULED_START_AT:{start_at}]] bật {target}",

    "bật {target} vào [[S:SCHEDULED_START_AT:{start_at}]]",

    "hẹn giờ mở {target} lúc [[S:SCHEDULED_START_AT:{start_at}]]",

    "đến [[S:SCHEDULED_START_AT:{start_at}]] thì bật {target}",

    "đúng [[S:SCHEDULED_START_AT:{start_at}]] mở {target}",

    "cho {target} bắt đầu hoạt động từ [[S:SCHEDULED_START_AT:{start_at}]]",
)


# 9.5. Bật đến một thời điểm
add(
    "TURN_ON", "on_end",

    "bật {target} đến [[S:SCHEDULED_END_AT:{end_at}]]",

    "mở {target} cho tới [[S:SCHEDULED_END_AT:{end_at}]]",

    "giữ {target} bật tới [[S:SCHEDULED_END_AT:{end_at}]]",

    "bật {target} và tự tắt vào [[S:SCHEDULED_END_AT:{end_at}]]",

    "cho {target} hoạt động đến [[S:SCHEDULED_END_AT:{end_at}]]",
)


# 9.6. DELAY + DURATION
add(
    "TURN_ON", "on_delay_duration",

    "sau [[S:SCHEDULED_DELAY:{delay}]] bật {target} trong [[S:DURATION:{duration}]]",

    "[[S:SCHEDULED_DELAY:{delay}]] nữa mở {target} khoảng [[S:DURATION:{duration}]]",

    "hẹn bật {target} sau [[S:SCHEDULED_DELAY:{delay}]] trong [[S:DURATION:{duration}]]",

    "đợi [[S:SCHEDULED_DELAY:{delay}]] rồi bật {target} trong [[S:DURATION:{duration}]]",
)


# 9.7. START_AT + DURATION
add(
    "TURN_ON", "on_start_duration",

    "lúc [[S:SCHEDULED_START_AT:{start_at}]] bật {target} trong [[S:DURATION:{duration}]]",

    "mở {target} trong [[S:DURATION:{duration}]] kể từ [[S:SCHEDULED_START_AT:{start_at}]]",

    "hẹn [[S:SCHEDULED_START_AT:{start_at}]] bật {target} khoảng [[S:DURATION:{duration}]]",
)


# 9.8. START_AT + END_AT
add(
    "TURN_ON", "on_start_end",

    "bật {target} từ [[S:SCHEDULED_START_AT:{start_at}]] đến [[S:SCHEDULED_END_AT:{end_at}]]",

    "từ [[S:SCHEDULED_START_AT:{start_at}]] tới [[S:SCHEDULED_END_AT:{end_at}]] hãy mở {target}",

    "lúc [[S:SCHEDULED_START_AT:{start_at}]] bật {target} và tự tắt vào [[S:SCHEDULED_END_AT:{end_at}]]",
)


# %% 10. INTENT TURN_OFF

# 10.1. Tắt ngay
add(
    "TURN_OFF", "off_now",

    "{action} {target}",

    "hãy {action} {target}",

    "làm ơn {action} {target}",

    "{action} giúp tôi {target}",

    "{action} hộ mình {target} nhé",

    "cho mình tắt {target} với",

    "{target} đang bật tắt giúp tôi đi",

    "phiền bạn {action} {target}",

    "giờ tắt {target} đi",

    "mình muốn tắt {target}",

    "có thể tắt {target} giúp tôi không",

    "tắt ngay {target} nhé",
)


# 10.2. Tắt trong một khoảng thời gian

add(
    "TURN_OFF", "off_duration",

    "tắt {target} trong [[S:DURATION:{duration}]]",

    "ngắt {target} khoảng [[S:DURATION:{duration}]]",

    "tắt {target} [[S:DURATION:{duration}]] rồi bật lại",

    "cho {target} ngừng hoạt động trong [[S:DURATION:{duration}]]",

    "giữ {target} ở trạng thái tắt trong [[S:DURATION:{duration}]]",

    "tạm tắt {target} trong vòng [[S:DURATION:{duration}]]",
)


# 10.3. Tắt sau một khoảng thời gian

add(
    "TURN_OFF", "off_delay",

    "sau [[S:SCHEDULED_DELAY:{delay}]] tắt {target}",

    "[[S:SCHEDULED_DELAY:{delay}]] nữa ngắt {target}",

    "hẹn tắt {target} sau [[S:SCHEDULED_DELAY:{delay}]]",

    "đợi [[S:SCHEDULED_DELAY:{delay}]] rồi tắt {target}",

    "cho {target} ngừng hoạt động sau [[S:SCHEDULED_DELAY:{delay}]]",

    "chờ thêm [[S:SCHEDULED_DELAY:{delay}]] hãy tắt {target}",
)


# 10.4. Tắt tại một thời điểm

add(
    "TURN_OFF", "off_start",

    "lúc [[S:SCHEDULED_START_AT:{start_at}]] tắt {target}",

    "tắt {target} vào [[S:SCHEDULED_START_AT:{start_at}]]",

    "hẹn giờ tắt {target} lúc [[S:SCHEDULED_START_AT:{start_at}]]",

    "đến [[S:SCHEDULED_START_AT:{start_at}]] thì ngắt {target}",

    "đúng [[S:SCHEDULED_START_AT:{start_at}]] hãy tắt {target}",

    "cho {target} ngừng hoạt động vào [[S:SCHEDULED_START_AT:{start_at}]]",
)


# 10.5. Tắt đến một thời điểm

add(
    "TURN_OFF", "off_end",

    "tắt {target} đến [[S:SCHEDULED_END_AT:{end_at}]]",

    "ngắt {target} cho tới [[S:SCHEDULED_END_AT:{end_at}]]",

    "giữ {target} tắt tới [[S:SCHEDULED_END_AT:{end_at}]]",

    "tắt {target} và bật lại vào [[S:SCHEDULED_END_AT:{end_at}]]",

    "cho {target} nghỉ đến [[S:SCHEDULED_END_AT:{end_at}]]",
)


# 10.6. DELAY + DURATION

add(
    "TURN_OFF", "off_delay_duration",

    "sau [[S:SCHEDULED_DELAY:{delay}]] tắt {target} trong [[S:DURATION:{duration}]]",

    "[[S:SCHEDULED_DELAY:{delay}]] nữa ngắt {target} khoảng [[S:DURATION:{duration}]]",

    "hẹn tắt {target} sau [[S:SCHEDULED_DELAY:{delay}]] trong [[S:DURATION:{duration}]]",

    "đợi [[S:SCHEDULED_DELAY:{delay}]] rồi tắt {target} trong [[S:DURATION:{duration}]]",
)


# 10.7. START_AT + DURATION

add(
    "TURN_OFF", "off_start_duration",

    "lúc [[S:SCHEDULED_START_AT:{start_at}]] tắt {target} trong [[S:DURATION:{duration}]]",

    "tắt {target} trong [[S:DURATION:{duration}]] kể từ [[S:SCHEDULED_START_AT:{start_at}]]",

    "hẹn [[S:SCHEDULED_START_AT:{start_at}]] ngắt {target} khoảng [[S:DURATION:{duration}]]",
)


# 10.8. START_AT + END_AT

add(
    "TURN_OFF", "off_start_end",

    "tắt {target} từ [[S:SCHEDULED_START_AT:{start_at}]] đến [[S:SCHEDULED_END_AT:{end_at}]]",

    "từ [[S:SCHEDULED_START_AT:{start_at}]] tới [[S:SCHEDULED_END_AT:{end_at}]] hãy ngắt {target}",

    "lúc [[S:SCHEDULED_START_AT:{start_at}]] tắt {target} và bật lại vào [[S:SCHEDULED_END_AT:{end_at}]]",
)


# %% 11. INTENT CANCEL_SCHEDULE

add(
    "CANCEL_SCHEDULE", "cancel_general",

    "hủy lịch của {target}",

    "xóa lịch điều khiển {target}",

    "bỏ hẹn giờ cho {target}",

    "xóa hẹn giờ của {target}",

    "hủy lịch đã đặt cho {target}",

    "bỏ lịch tự động của {target}",

    "không cần lịch điều khiển {target} nữa",

    "hủy các lịch đã cài cho {target}",
)


add(
    "CANCEL_SCHEDULE", "cancel_on_off",

    "hủy lịch bật {target}",

    "hủy lịch tắt {target}",

    "xóa lịch mở {target}",

    "bỏ lịch tự động tắt {target}",

    "hủy lệnh hẹn bật {target}",

    "bỏ cái hẹn tắt {target} đi",
)


add(
    "CANCEL_SCHEDULE", "cancel_time",

    "hủy lịch bật {target} lúc [[S:SCHEDULED_START_AT:{start_at}]]",

    "xóa lịch tắt {target} lúc [[S:SCHEDULED_START_AT:{start_at}]]",

    "bỏ hẹn bật {target} sau [[S:SCHEDULED_DELAY:{delay}]]",

    "hủy hẹn tắt {target} sau [[S:SCHEDULED_DELAY:{delay}]]",

    "bỏ lịch mở {target} trong [[S:DURATION:{duration}]]",

    "hủy lịch bật {target} đến [[S:SCHEDULED_END_AT:{end_at}]]",
)


# %% 12. INTENT QUERY_STATUS

add(
    "QUERY_STATUS", "query_state",

    "{target} đang bật hay tắt",

    "{target} có đang bật không",

    "{target} có đang tắt không",

    "{target} hiện tại có hoạt động không",

    "{target} đã bật chưa",

    "{target} đã tắt chưa",

    "{target} còn hoạt động không",

    "kiểm tra trạng thái {target}",

    "cho tôi biết trạng thái của {target}",

    "xem giúp tôi {target} đang bật hay tắt",

    "kiểm tra xem {target} có đang chạy không",

    "hiện giờ {target} có hoạt động không",

    "bây giờ {target} đang ở trạng thái nào",

    "{target} còn đang chạy à",

    "hình như {target} đang bật phải không",

    "xem {target} đã tắt chưa giúp mình",

    "báo trạng thái hiện tại của {target} cho tôi",

    "cho hỏi {target} đang mở à",
)


# %% 13. INTENT NO_ACTION

# Người dùng không muốn thay đổi trạng thái thiết bị.

add(
    "NO_ACTION", "no_action_negation",

    "đừng bật {target}",

    "đừng tắt {target}",

    "không cần bật {target}",

    "không cần tắt {target}",

    "tạm thời chưa bật {target}",

    "tạm thời chưa tắt {target}",

    "chưa cần mở {target} đâu",

    "thôi không bật {target} nữa",

    "thôi không tắt {target} nữa",

    "không được bật {target}",

    "không được tắt {target}",

    "khoan hãy bật {target}",

    "khoan hãy tắt {target}",

    "chớ bật {target}",

    "chớ tắt {target}",
)


add(
    "NO_ACTION", "no_action_keep",

    "giữ nguyên trạng thái của {target}",

    "để nguyên {target} như hiện tại",

    "không thay đổi trạng thái {target}",

    "cứ để {target} như thế đi",

    "không cần điều khiển {target}",

    "không cần làm gì với {target}",

    "để yên {target} nhé",
)


add(
    "NO_ACTION", "no_action_time",

    "đừng bật {target} sau [[S:SCHEDULED_DELAY:{delay}]]",

    "đừng tắt {target} sau [[S:SCHEDULED_DELAY:{delay}]]",

    "không bật {target} lúc [[S:SCHEDULED_START_AT:{start_at}]]",

    "không tắt {target} lúc [[S:SCHEDULED_START_AT:{start_at}]]",
)


# %% 14. INTENT UNKNOWN

# 14.1. Câu không liên quan đến Smart Home

add(
    "UNKNOWN", "unknown_general",

    "xin chào",

    "chào buổi sáng",

    "chào buổi tối",

    "cảm ơn bạn",

    "bạn tên là gì",

    "hôm nay thời tiết thế nào",

    "ngày mai có mưa không",

    "hôm nay là thứ mấy",

    "bây giờ là mấy giờ",

    "kể cho tôi một câu chuyện",

    "hát cho tôi nghe một bài",

    "đọc tin tức hôm nay đi",

    "mở nhạc thư giãn",

    "tìm cho tôi một bộ phim hay",

    "hôm nay nóng quá",

    "tôi đang cảm thấy mệt",

    "tôi muốn đi ngủ",

    "tôi muốn ăn cơm",

    "chúc ngủ ngon",

    "hôm nay có gì mới",
)


# 14.2. Câu lệnh thiếu thông tin

add(
    "UNKNOWN", "unknown_missing",

    "bật đi",

    "tắt đi",

    "mở lên",

    "ngắt đi",

    "bật cái đó lên",

    "tắt cái kia giúp tôi",

    "làm gì đó đi",

    "điều khiển giúp tôi",

    "bật một cái gì đó",

    "tắt cái thiết bị đó",
)


# 14.3. Câu nhắc đến thiết bị
# nhưng không xác định được hành động điều khiển.

add(
    "UNKNOWN", "unknown_device",

    "{target} có giá bao nhiêu",

    "mua {target} ở đâu",

    "{target} của hãng nào",

    "sửa {target} như thế nào",

    "tại sao {target} bị hỏng",

    "tôi muốn thay {target} mới",

    "tôi chưa biết có nên bật {target} không",

    "tôi đang nghĩ xem có nên tắt {target} hay không",

    "hướng dẫn sử dụng {target}",

    "{target} tiêu thụ bao nhiêu điện",

    "hôm qua tôi đã sửa {target}",

    "tôi vừa mua {target}",

    "tôi thích {target}",

    "tôi muốn vệ sinh {target}",
)


# 14.4. Nhiều hành động độc lập trong một câu.
# Kiến trúc hiện tại không biểu diễn được nhiều Intent.

add(
    "UNKNOWN", "unknown_multi_intent",

    "bật {target} và tắt {target2}",

    "tắt {target} rồi bật {target2}",

    "mở {target} đồng thời ngắt {target2}",

    "hủy lịch của {target} rồi bật {target2}",

    "bật {target} và kiểm tra trạng thái {target2}",

    "tắt {target} đồng thời hủy lịch của {target2}",

    "kiểm tra {target} đang bật hay tắt rồi mở {target2}",

    "tôi muốn bật {target} nhưng lại muốn tắt nó",
)


# %% 15. PHÂN BỐ NHÓM THỜI GIAN
# Áp dụng cho TURN_ON và TURN_OFF.
TIME_PATTERN_RATIOS = {
    "now": 0.30,
    "duration": 0.15,
    "delay": 0.15,
    "start": 0.15,
    "end": 0.10,
    "delay_duration": 0.05,
    "start_duration": 0.05,
    "start_end": 0.05,
}


# %% 16. PHÂN BỐ ĐỘ PHỨC TẠP CỦA TAG

# Key: số lượng TAG trong target.
# Value: tỷ lệ mong muốn.

TARGET_TAG_RATIOS = {
    1: 0.25,
    2: 0.40,
    3: 0.25,
    4: 0.10,
}


# %% 17. KIỂM TRA CẤU HÌNH

if __name__ == "__main__":

    print("===== SEED CONFIG =====")

    print("Tổng số mẫu dự kiến:", TOTAL_SAMPLES)

    print("Số thiết bị:", len(DEVICES))

    print("Số phòng:", len(ROOMS))

    print("Số tầng:", len(FLOORS))

    print("Số khu vực:", len(AREAS))

    print("Số đặc điểm:", len(ATTRIBUTES))

    print("Số template đối tượng:", len(TARGET_TEMPLATES))

    print("Số template câu lệnh:", len(TEMPLATES))

    print("\nSố template theo Intent:")

    for intent in INTENT_RATIOS:

        count = 0

        for template in TEMPLATES:

            if template[0] == intent:
                count += 1

        print(intent, ":", count)