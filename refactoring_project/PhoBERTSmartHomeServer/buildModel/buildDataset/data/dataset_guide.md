# THIẾT KẾ VÀ XÂY DỰNG DATASET PHỤC VỤ FINE-TUNING PHOBERT

# I. TỔ CHỨC THƯ MỤC VÀ CHỨC NĂNG CÁC CHƯƠNG TRÌNH

## 1. Cấu trúc thư mục

```text
NLP-Server/
├── dataset/
│   ├── config/
│   │   ├── labels.json
│   │   └── label_maps.json
│   │
│   └── data/
│       ├── raw/
│       │   └── smarthome_seed.jsonl
│       ├── splits/
│       │   ├── train.jsonl
│       │   ├── validation.jsonl
│       │   └── test.jsonl
│       ├── splits_backup/
│       ├── splits_normalized_backup/
│       └── rejected/
│
├── scripts/
│   ├── dataset/
│   │   ├── 1_build_label_maps.py
│   │   ├── 2_build_seed_dataset.py
│   │   ├── seed_config.py
│   │   ├── validate_dataset.py
│   │   ├── 4_split_dataset.py
│   │   ├── 5_normalize_dataset.py
│   │   └── 6_filter_dataset.py
│   │
│   └── preprocessing/
│       └── test_dataset_pipeline.py
│
└── reports/
    └── preprocessing_errors.jsonl
```

## 2. Chức năng các thư mục và chương trình

### 2.1. dataset/config/ và 1_build_label_maps.py

- `labels.json`: File lưu các nhãn mà hệ thống sử dụng.
- `1_build_label_maps.py`: Chương trình xây dựng ID cho từng nhãn
  bằng cách đánh số lần lượt từ 0 trong mỗi danh sách nhãn.
- `label_maps.json`: Lưu kết quả ánh xạ hai chiều giữa nhãn và ID.

### 2.2. seed_config.py và 2_build_seed_dataset.py

- `seed_config.py`: Chứa các template, danh sách giá trị dùng để
  thay thế placeholder và các tỷ lệ phân bố dữ liệu.
- `2_build_seed_dataset.py`: Chương trình tự động sinh và gán nhãn
  10.000 mẫu dữ liệu từ cấu hình trên.
- Dữ liệu ban đầu được lưu tại:

  `dataset/data/raw/smarthome_seed.jsonl`

### 2.3. validate_dataset.py

Chương trình kiểm tra tính hợp lệ của dataset:

- Kiểm tra cấu trúc JSON và các trường bắt buộc.
- Kiểm tra nhãn Intent, Device Entity và Schedule Entity.
- Kiểm tra vị trí start, end và các entity chồng lấn.
- Phát hiện câu trùng lặp, ID trùng lặp.
- Thống kê dữ liệu và kiểm tra độ phủ nhãn.

Chương trình chỉ phát hiện và thông báo lỗi, không sửa dataset.

### 2.4. 4_split_dataset.py

Chia dataset gốc thành ba tập dữ liệu:

- Train: 70%.
- Validation: 15%.
- Test: 15%.

Các mẫu được sinh từ cùng một template được đưa vào cùng
một tập dữ liệu nhằm hạn chế Data Leakage.

Các template có nội dung giống hệt nhau cũng được gom chung
khi phân chia, kể cả khi có template_group khác nhau.

Kết quả được lưu tại `dataset/data/splits/`.

### 2.5. 5_normalize_dataset.py

Đọc ba file Train, Validation và Test, sau đó chuẩn hóa
cách đặt dấu thanh tiếng Việt theo VnCoreNLP.

- `splits_backup/`: Sao lưu dữ liệu trước khi chuẩn hóa.
- `splits/`: Lưu dữ liệu sau khi chuẩn hóa.

Quá trình chuẩn hóa phải bảo đảm không làm sai lệch
vị trí của các entity.

### 2.6. test_dataset_pipeline.py

Kiểm tra khả năng tương thích của dataset với pipeline
tiền xử lý dữ liệu:

- Word Segmentation.
- Tokenization.
- Label Alignment.
- DataLoader.

Các mẫu xảy ra lỗi được ghi vào:

`reports/preprocessing_errors.jsonl`

### 2.7. 6_filter_dataset.py

Loại bỏ những mẫu bị xung đột giữa ranh giới từ do VnCoreNLP
xác định và ranh giới entity, dựa trên báo cáo lỗi và các
điều kiện sàng lọc.

- `splits_normalized_backup/`: Sao lưu dữ liệu đã chuẩn hóa
  nhưng chưa sàng lọc.
- `rejected/`: Lưu các mẫu bị loại bỏ.
- `splits/`: Lưu dữ liệu cuối cùng phục vụ huấn luyện,
  validation và test.

Sau khi sàng lọc, chạy lại test_dataset_pipeline.py để kiểm tra.

## 3. Thứ tự thực hiện các chương trình

```text
1_build_label_maps.py
         ↓
2_build_seed_dataset.py
         ↓
validate_dataset.py
         ↓
4_split_dataset.py
         ↓
5_normalize_dataset.py
         ↓
test_dataset_pipeline.py
         ↓
6_filter_dataset.py (nếu có lỗi đủ điều kiện sàng lọc)
         ↓
test_dataset_pipeline.py
         ↓
Dataset hoàn chỉnh
```

---

# II. CẤU TRÚC DỮ LIỆU

## 1. Cấu trúc của một mẫu dữ liệu

Mỗi mẫu dữ liệu được biểu diễn dưới dạng một object JSON
chứa các trường:

| Trường | Ý nghĩa |
|---|---|
| id | Định danh duy nhất của mẫu dữ liệu |
| text | Nội dung câu lệnh |
| intent | Ý định của người dùng |
| device_entities | Mảng chứa các entity mô tả thiết bị |
| schedule_entities | Mảng chứa các entity chỉ thời gian |
| template_group | Định danh template được dùng để sinh mẫu |

Mỗi entity được xác định bởi bốn trường:

- `type`: Loại entity.
- `text`: Nội dung entity.
- `start`: Vị trí ký tự bắt đầu.
- `end`: Vị trí ngay sau ký tự cuối cùng.

Ví dụ:

```json
{
    "id": "ex_000001",
    "text": "sau 10 phút bật đèn phòng khách",
    "intent": "TURN_ON",
    "device_entities": [
        {
            "type": "TAG",
            "text": "đèn",
            "start": 16,
            "end": 19
        },
        {
            "type": "TAG",
            "text": "phòng khách",
            "start": 20,
            "end": 31
        }
    ],
    "schedule_entities": [
        {
            "type": "SCHEDULED_DELAY",
            "text": "10 phút",
            "start": 4,
            "end": 11
        }
    ],
    "template_group": "on_delay_01"
}
```

Vị trí ký tự được đánh số từ 0 và phải thỏa mãn:

`text[start:end] == entity["text"]`

Ví dụ trên là mẫu minh họa, không phải bản ghi trích trực tiếp
từ dataset.

## 2. Hệ thống nhãn

### 2.1. Intent

Dự án sử dụng 6 nhãn Intent:

| Intent | Ý nghĩa |
|---|---|
| TURN_ON | Bật hoặc khởi động thiết bị |
| TURN_OFF | Tắt hoặc dừng thiết bị |
| CANCEL_SCHEDULE | Hủy lịch điều khiển của thiết bị |
| QUERY_STATUS | Truy vấn trạng thái thiết bị |
| NO_ACTION | Người dùng không muốn thực hiện hành động |
| UNKNOWN | Yêu cầu không xác định được hoặc ngoài phạm vi hỗ trợ |

NO_ACTION và UNKNOWN đều dẫn tới kết quả là hệ thống
không thực hiện thao tác điều khiển thiết bị.

### 2.2. Device Entity

Entity là một từ hoặc cụm từ mang thông tin mà hệ thống
cần nhận diện và trích xuất.

Ví dụ:

> Bật đèn học phòng con gái tầng 2.

Các Device Entity cần trích xuất:

- đèn học
- phòng con gái
- tầng 2

Dự án không phân loại riêng tên thiết bị, vị trí, tầng hay
đặc điểm bằng các loại entity khác nhau mà sử dụng chung
loại entity là TAG.

Trong quá trình tiền xử lý, các entity được chuyển thành
nhãn BIO (Beginning - Inside - Outside):

- B-TAG: Bắt đầu một entity.
- I-TAG: Tiếp nối entity.
- O: Không thuộc Device Entity nào.

Ví dụ minh họa:

| Thành phần | Nhãn |
|---|---|
| bật | O |
| đèn | B-TAG |
| phòng | B-TAG |
| khách | I-TAG |

Trong thực tế, nhãn BIO được xác định sau Word Segmentation.
Nếu "phòng khách" được ghép thành một word thì toàn bộ word
đó mang nhãn B-TAG.

### 2.3. Schedule Entity

Dự án sử dụng bốn loại Schedule Entity:

| Loại entity | Ý nghĩa | Ví dụ |
|---|---|---|
| DURATION | Khoảng thời gian duy trì trạng thái | Bật đèn trong 10 phút |
| SCHEDULED_DELAY | Khoảng thời gian cần chờ | Bật đèn sau 10 phút |
| SCHEDULED_START_AT | Thời điểm bắt đầu | Bật đèn lúc 19 giờ |
| SCHEDULED_END_AT | Thời điểm kết thúc | Bật đèn đến 22 giờ |

Tương tự Device Entity, Schedule Entity cũng sử dụng BIO:

```text
O
B-DURATION
I-DURATION
B-SCHEDULED_DELAY
I-SCHEDULED_DELAY
B-SCHEDULED_START_AT
I-SCHEDULED_START_AT
B-SCHEDULED_END_AT
I-SCHEDULED_END_AT
```

Như vậy, mô hình được huấn luyện với ba hệ thống nhãn:

- Intent: 6 nhãn.
- Device Tag: 3 nhãn.
- Time Tag: 9 nhãn.

---

# III. THUẬT TOÁN TỰ ĐỘNG SINH DATASET

## 1. Mục tiêu và ý tưởng thuật toán

Mục tiêu cuối cùng là xây dựng 10.000 mẫu dữ liệu phục vụ
fine-tuning PhoBERT, có sự đa dạng về cách diễn đạt,
thông tin thiết bị, vị trí, đặc điểm và thời gian,
đồng thời bao phủ các trường hợp điều khiển cần thiết.

Thay vì chuẩn bị và gán nhãn thủ công từng mẫu, dự án
thiết kế trước các template (mẫu câu), sau đó thay thế
các giá trị vào từng vị trí trong template để tạo thành
câu lệnh hoàn chỉnh.

Ví dụ, xét một mẫu câu đơn giản:

```text
{action} {device} ở {room}
```

Thay các giá trị khác nhau vào template, ta có thể sinh ra:

```text
bật đèn ở phòng khách
mở quạt trần ở phòng ăn
khởi động máy bơm ở phòng ngủ
```

Tuy nhiên, nếu duyệt qua toàn bộ tổ hợp có thể có giữa
template và các danh sách giá trị thì số lượng mẫu sinh ra
sẽ rất lớn và khó kiểm soát tỷ lệ.

Do đó, ý tưởng của thuật toán là:

- Quản lý các template theo từng nhóm (family).
- Xác định trước số lượng mẫu cần sinh theo Intent và
  các family cần kiểm soát.
- Xáo trộn danh sách template, sau đó lựa chọn template theo thứ tự luân phiên
- Lựa chọn ngẫu nhiên các giá trị thay thế placeholder.
- Lựa chọn số lượng TAG theo xác suất có trọng số.
- Sử dụng marker để tự động gán nhãn và tính vị trí entity.

Toàn bộ quá trình được chia thành hai phần chính:

1. Chuẩn bị dữ liệu thủ công tại seed_config.py.
2. Sử dụng 2_build_seed_dataset.py để tự động sinh dữ liệu.

---

## 2. Chuẩn bị dữ liệu thủ công

### 2.1. Thiết kế và phân nhóm template câu lệnh

Dự án thiết kế 206 template câu lệnh, được phân nhóm
theo hai cấp quản lý là Intent và family.

Cấu trúc tổ chức:

```text
Intent
   └── Family
          └── Template cụ thể
```

Dự án sử dụng 6 Intent. Mỗi Intent có một hoặc nhiều family,
mỗi family chứa các template có cùng đặc điểm ngữ nghĩa
nhưng khác nhau về cách diễn đạt.

Ví dụ:

```text
TURN_ON
├── on_now
│   ├── on_now_01: {action} {target}
│   ├── on_now_02: hãy {action} {target}
│   ├── on_now_03: làm ơn {action} {target}
│   └── ...
│
├── on_duration
│   ├── on_duration_01
│   ├── on_duration_02
│   └── ...
│
├── on_delay
├── on_start
├── on_end
├── on_delay_duration
├── on_start_duration
└── on_start_end
```

Mỗi template được lưu dưới dạng một tuple:

```python
(
    "TURN_ON",
    "on_duration_01",
    "{action} {target} trong [[S:DURATION:{duration}]]"
)
```

Ba thành phần lần lượt là:

- intent: Nhãn Intent của template.
- template_group: Định danh của từng template cụ thể.
- template: Nội dung mẫu câu.

Trong ví dụ trên, family là on_duration, còn định danh
của template là on_duration_01.

Quy tắc đặt tên:

`template_group = family + "_" + số thứ tự`

Toàn bộ 206 template được lưu trong danh sách TEMPLATES.

#### Phân bố template theo Intent

| Intent | Số family | Số template |
|---|---:|---:|
| TURN_ON | 8 | 45 |
| TURN_OFF | 8 | 45 |
| CANCEL_SCHEDULE | 3 | 20 |
| QUERY_STATUS | 1 | 18 |
| NO_ACTION | 3 | 26 |
| UNKNOWN | 4 | 52 |
| Tổng | 27 | 206 |

Riêng đối với TURN_ON và TURN_OFF, mỗi Intent có 8 family
được phân chia dựa trên đặc điểm thời gian.

| Family TURN_ON | Family TURN_OFF | Số template mỗi family |
|---|---|---:|
| on_now | off_now | 12 |
| on_duration | off_duration | 6 |
| on_delay | off_delay | 6 |
| on_start | off_start | 6 |
| on_end | off_end | 5 |
| on_delay_duration | off_delay_duration | 4 |
| on_start_duration | off_start_duration | 3 |
| on_start_end | off_start_end | 3 |
| Tổng | | 45 |

Ví dụ đối với TURN_ON:

| Nhóm | Ví dụ |
|---|---|
| now | Bật đèn phòng khách |
| duration | Bật đèn phòng khách trong 30 phút |
| delay | Sau 10 phút bật đèn phòng khách |
| start | Bật đèn phòng khách vào 19 giờ |
| end | Bật đèn phòng khách đến 22 giờ |
| delay_duration | Sau 10 phút bật đèn phòng khách trong 30 phút |
| start_duration | Lúc 19 giờ bật đèn phòng khách trong 30 phút |
| start_end | Bật đèn phòng khách từ 19 giờ đến 21 giờ |

Thuật toán cần kiểm soát riêng số lượng mẫu sinh ra của
8 family trong mỗi Intent này nhằm bảo đảm dữ liệu
bao phủ các trường hợp điều khiển thời gian.

Đối với bốn Intent còn lại, các template cũng được chia
thành family nhưng không thiết lập tỷ lệ sinh mẫu riêng
cho từng family.

| Intent | Family | Số template | Ví dụ |
|---|---|---:|---|
| CANCEL_SCHEDULE | cancel_general | 8 | Hủy lịch của đèn phòng khách |
| CANCEL_SCHEDULE | cancel_on_off | 6 | Hủy lịch bật đèn phòng khách |
| CANCEL_SCHEDULE | cancel_time | 6 | Hủy lịch bật đèn phòng khách lúc 19 giờ |
| QUERY_STATUS | query_state | 18 | Đèn phòng khách đang bật hay tắt |
| NO_ACTION | no_action_negation | 15 | Đừng bật đèn phòng khách |
| NO_ACTION | no_action_keep | 7 | Giữ nguyên trạng thái của đèn phòng khách |
| NO_ACTION | no_action_time | 4 | Đừng bật đèn phòng khách sau 10 phút |
| UNKNOWN | unknown_general | 20 | Hôm nay thời tiết thế nào |
| UNKNOWN | unknown_missing | 10 | Bật đi |
| UNKNOWN | unknown_device | 14 | Đèn phòng khách có giá bao nhiêu |
| UNKNOWN | unknown_multi_intent | 8 | Bật đèn phòng khách và tắt quạt phòng ngủ |


### 2.2. Thiết kế placeholder và các danh sách giá trị

Mỗi template có thể chứa một hoặc nhiều placeholder,
chẳng hạn như:

```text
{action} {target} trong [[S:DURATION:{duration}]]
```

Placeholder là vị trí được dùng để điền các giá trị
trong quá trình sinh câu lệnh.

Đối với từng loại placeholder, dự án chuẩn bị các
danh sách giá trị tương ứng.

| Danh sách | Số lượng | Placeholder | Ví dụ |
|---|---:|---|---|
| DEVICES | 26 | {device} | đèn, quạt, máy bơm |
| ROOMS | 16 | {room} | phòng khách, phòng ngủ |
| FLOORS | 13 | {floor} | tầng 1, tầng hai, tầng hầm |
| AREAS | 21 | {area} | ban công, sân vườn |
| ATTRIBUTES | 9 | {attribute} | số 1, bên trái |
| ACTIONS | 6 | {action} | bật, mở, tắt, ngắt |
| TIME_INTERVALS | 33 | {duration}, {delay} | 10 phút, nửa tiếng |
| TIME_POINTS | 43 | {start_at}, {end_at} | 19 giờ, 6 giờ sáng |
| TIME_WINDOWS | 18 cặp | {start_at} và {end_at} | 19 giờ - 21 giờ |

Một số lưu ý:

- ACTIONS được chia riêng theo Intent:

  - TURN_ON: bật, mở, kích hoạt, khởi động.
  - TURN_OFF: tắt, ngắt.

- TIME_INTERVALS dùng chung cho DURATION và SCHEDULED_DELAY.
- TIME_POINTS dùng chung cho SCHEDULED_START_AT và SCHEDULED_END_AT.

Việc dùng chung giá trị thời gian giúp mô hình học cách
phân biệt loại entity dựa vào ngữ cảnh.

Ví dụ:

```text
bật đèn trong 10 phút  -> DURATION
bật đèn sau 10 phút    -> SCHEDULED_DELAY
```

TIME_WINDOWS chứa các cặp thời điểm bắt đầu và kết thúc
được thiết kế trước nhằm tránh sinh ra các cặp thời gian
không hợp lý.

Ví dụ:

```python
TIME_WINDOWS = [
    ("6 giờ", "7 giờ"),
    ("13 giờ", "15 giờ"),
    ("19 giờ", "21 giờ"),
    ("10 giờ tối nay", "6 giờ sáng mai"),
    # ...
]
```

Các danh sách trên chỉ là nguồn dữ liệu để sinh mẫu
huấn luyện, không phải danh sách giới hạn những từ
mà mô hình có thể nhận diện.

Ví dụ, dù AREAS không chứa "khu cho bé" hoặc "khu giặt là",
mô hình vẫn có khả năng nhận diện các cụm từ này nhờ
khả năng tổng quát hóa (Generalization). Khả năng đó
cần được kiểm chứng sau khi huấn luyện.


### 2.3. Thiết kế riêng placeholder {target}

Khác với các placeholder thông thường, {target} không
được lấy trực tiếp từ một danh sách giá trị cố định.

Nguyên nhân là một đối tượng có thể được mô tả bằng
nhiều TAG khác nhau.

Ví dụ:

```text
đèn                          -> 1 TAG
đèn phòng khách              -> 2 TAG
đèn phòng khách tầng 2       -> 3 TAG
đèn số 1 phòng khách tầng 2  -> 4 TAG
```

Do đó, dự án thiết kế riêng 11 template mô tả đối tượng
để phục vụ việc sinh giá trị cho {target}.

```python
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
```

11 target template được chia thành 4 nhóm:

| Số TAG trong target | Số template | Xác suất lựa chọn |
|---|---:|---:|
| 1 TAG | 1 | 25% |
| 2 TAG | 5 | 40% |
| 3 TAG | 4 | 25% |
| 4 TAG | 1 | 10% |

Việc tách riêng TARGET_TEMPLATES giúp tái sử dụng các
cấu trúc mô tả đối tượng trong 206 template câu lệnh
mà không cần viết lại nhiều lần.

Như vậy:

- TEMPLATES: Quy định cấu trúc của câu lệnh.
- TARGET_TEMPLATES: Quy định cấu trúc của đối tượng
  được nhắc đến trong câu lệnh.


### 2.4. Thiết kế marker phục vụ việc tự động gán nhãn

Marker là ký hiệu được sử dụng để đánh dấu những phần
văn bản cần được gán nhãn entity.

Ví dụ:

```text
[[D:{device}]] tại [[D:{area}]] [[D:{floor}]]
```

Sau khi thay thế placeholder:

```text
[[D:đèn]] tại [[D:ban công]] [[D:tầng 2]]
```

Dựa vào các marker D, thuật toán biết rằng "đèn",
"ban công" và "tầng 2" là ba Device Entity riêng biệt
cần được gán loại entity là TAG.

Từ "tại" nằm ngoài marker nên không thuộc entity nào.

Đối với thông tin thời gian:

```text
[[S:SCHEDULED_DELAY:{delay}]]
```

Trong đó:

- S: Cho biết đây là Schedule Entity.
- SCHEDULED_DELAY: Loại entity cần gán.
- {delay}: Placeholder cần thay thế giá trị.

Ví dụ sau khi thay thế:

```text
[[S:SCHEDULED_DELAY:10 phút]]
```

Thuật toán biết rằng "10 phút" là một Schedule Entity
có loại SCHEDULED_DELAY.

Tóm lại:

- Placeholder: Dùng để sinh nội dung câu.
- Marker: Dùng để xác định loại và ranh giới entity.

Các marker sẽ bị loại bỏ khi tạo ra mẫu dữ liệu cuối cùng.


### 2.5. Thiết lập tỷ lệ phân bố dữ liệu

Dự án thiết lập tổng số mẫu cần sinh là 10.000.

Tỷ lệ phân bố theo Intent (INTENT_RATIOS):

| Intent | Tỷ lệ | Số mẫu cần sinh |
|---|---:|---:|
| TURN_ON | 30% | 3000 |
| TURN_OFF | 30% | 3000 |
| CANCEL_SCHEDULE | 10% | 1000 |
| QUERY_STATUS | 10% | 1000 |
| NO_ACTION | 10% | 1000 |
| UNKNOWN | 10% | 1000 |
| Tổng | 100% | 10000 |

Riêng đối với TURN_ON và TURN_OFF, tiếp tục thiết lập
tỷ lệ cho từng nhóm thời gian (TIME_PATTERN_RATIOS).

| Nhóm thời gian | Tỷ lệ | TURN_ON | TURN_OFF |
|---|---:|---:|---:|
| now | 30% | 900 | 900 |
| duration | 15% | 450 | 450 |
| delay | 15% | 450 | 450 |
| start | 15% | 450 | 450 |
| end | 10% | 300 | 300 |
| delay_duration | 5% | 150 | 150 |
| start_duration | 5% | 150 | 150 |
| start_end | 5% | 150 | 150 |
| Tổng | 100% | 3000 | 3000 |

Ngoài ra, thiết lập xác suất lựa chọn số lượng TAG
trong mỗi target (TARGET_TAG_RATIOS):

```python
TARGET_TAG_RATIOS = {
    1: 0.25,
    2: 0.40,
    3: 0.25,
    4: 0.10,
}
```

Cần phân biệt:

- INTENT_RATIOS và TIME_PATTERN_RATIOS dùng để tính
  trước số lượng mẫu cụ thể cần sinh.
- TARGET_TAG_RATIOS dùng để lựa chọn số lượng TAG
  theo xác suất có trọng số.

---

## 3. Triển khai thuật toán sinh dữ liệu

Sau khi hoàn thành việc chuẩn bị dữ liệu thủ công
tại seed_config.py, thuật toán bắt đầu sinh dataset.

### 3.1. Khởi tạo và xác định số lượng mẫu cần sinh

Thuật toán sử dụng hai tham số:

```python
RANDOM_SEED = 42
TOTAL_SAMPLES = 10000
```

RANDOM_SEED cố định giúp quá trình sinh dữ liệu ngẫu nhiên
có thể tái tạo khi chạy lại với cùng cấu hình và chương trình.

Dựa vào các tỷ lệ đã thiết lập, thuật toán tính số lượng
mẫu cần sinh cho từng Intent và các family cần kiểm soát.

Ví dụ:

```text
TURN_ON = 10000 × 30% = 3000 mẫu

on_duration = 3000 × 15% = 450 mẫu
```

Như vậy, trước khi sinh dữ liệu, thuật toán đã biết
cụ thể cần sinh bao nhiêu mẫu cho từng nhóm.

Trong quá trình tính số lượng mẫu theo tỷ lệ, kết quả
có thể là số thập phân.

Thuật toán lấy phần nguyên của từng kết quả, sau đó
phân bổ số mẫu còn thiếu cho các nhóm có phần thập
phân lớn nhất.

Ví dụ, cần sinh 11 mẫu theo tỷ lệ 50%, 30%, 20%:

| Nhóm | Kết quả tính | Phần nguyên | Số mẫu cuối cùng |
|---|---:|---:|---:|
| A | 5.5 | 5 | 6 |
| B | 3.3 | 3 | 3 |
| C | 2.2 | 2 | 2 |
| Tổng | 11 | 10 | 11 |

Cách này giúp bảo đảm tổng số mẫu sau khi phân bổ
đúng bằng số lượng mẫu yêu cầu.

Hàm thực hiện: allocate_samples().

### 3.2. Lựa chọn template và thay thế placeholder

Giả sử thuật toán đang sinh 450 mẫu cho family on_duration.

Đầu tiên, thuật toán sao chép danh sách 6 template
thuộc family on_duration, sau đó xáo trộn thứ tự
của danh sách.

Ví dụ:

```text
Danh sách ban đầu:
[T1, T2, T3, T4, T5, T6]

Sau khi xáo trộn:
[T3, T1, T5, T2, T6, T4]
```

Tiếp theo, thuật toán lựa chọn lần lượt từng template
để sinh dữ liệu. Khi đến cuối danh sách thì quay lại
template đầu tiên.

```text
Vòng 1: T3 → T1 → T5 → T2 → T6 → T4
Vòng 2: T3 → T1 → T5 → T2 → T6 → T4
Vòng 3: T3 → T1 → T5 → T2 → T6 → T4
...
```

Phương pháp này được gọi là Round Robin
(lựa chọn luân phiên).

Nếu cả 6 template đều có thể sinh đủ mẫu không trùng lặp
thì mỗi template sẽ sinh:

450 / 6 = 75 mẫu.

Việc lựa chọn luân phiên giúp tăng độ phủ template
và hạn chế sự chênh lệch về số lần sử dụng template.

Đối với TURN_ON và TURN_OFF, thuật toán thực hiện
luân phiên trong từng family.

Đối với 4 Intent còn lại, thuật toán thực hiện luân phiên
trên toàn bộ danh sách template thuộc Intent tương ứng.

Giả sử lựa chọn được on_duration_01:

```text
{action} {target} trong [[S:DURATION:{duration}]]
```

Template chứa ba placeholder cần thay thế là
{action}, {target} và {duration}.

Đối với các placeholder thông thường, thuật toán lấy
ngẫu nhiên giá trị từ danh sách tương ứng.

Ví dụ:

| Placeholder | Nguồn dữ liệu | Giá trị được chọn |
|---|---|---|
| {action} | ACTIONS["TURN_ON"] | bật |
| {duration} | TIME_INTERVALS | 30 phút |

Riêng {target} được sinh bằng thuật toán con sử dụng
phương pháp lựa chọn ngẫu nhiên có trọng số.

Nếu template chứa cả {start_at} và {end_at}, lựa chọn
một cặp giá trị từ TIME_WINDOWS thay vì chọn độc lập
hai thời điểm.

### 3.3. Thuật toán con sinh target

Đầu tiên, thuật toán lựa chọn số lượng TAG dựa vào
xác suất được thiết lập trong TARGET_TAG_RATIOS.

Phương pháp này được gọi là Weighted Random Sampling
(lựa chọn ngẫu nhiên theo xác suất có trọng số).

Có thể hiểu đơn giản là sinh một số ngẫu nhiên r
trong khoảng từ 0 đến nhỏ hơn 1.

| Khoảng giá trị của r | Số TAG được chọn | Xác suất |
|---|---:|---:|
| 0 đến dưới 0.25 | 1 | 25% |
| 0.25 đến dưới 0.65 | 2 | 40% |
| 0.65 đến dưới 0.90 | 3 | 25% |
| 0.90 đến dưới 1.00 | 4 | 10% |

Ví dụ, sinh được r = 0.78 thì lựa chọn target có 3 TAG.

Sau đó, thuật toán lựa chọn ngẫu nhiên một trong 4
target template thuộc nhóm 3 TAG.

Giả sử lựa chọn được:

```text
[[D:{device}]] [[D:{room}]] [[D:{floor}]]
```

Tiếp tục lựa chọn ngẫu nhiên các giá trị:

- device = đèn học.
- room = phòng con gái.
- floor = tầng 2.

Kết quả target:

```text
[[D:đèn học]] [[D:phòng con gái]] [[D:tầng 2]]
```

Lưu ý: Các marker D vẫn được giữ nguyên.

Đối với những template chứa cả {target} và {target2},
thuật toán sinh target được gọi hai lần.

Ví dụ:

```text
bật {target} và tắt {target2}
```

Có thể sinh ra:

```text
bật đèn phòng khách tầng 2 và tắt quạt nhà bếp
```

Mẫu này mang Intent UNKNOWN theo thiết kế của
family unknown_multi_intent.

Tỷ lệ số lượng TAG được áp dụng cho mỗi target,
không phải tổng số TAG trong toàn bộ câu.

### 3.4. Ghép câu và tự động gán nhãn

Sau khi sinh đầy đủ các giá trị, thuật toán thay thế
chúng vào template câu lệnh ban đầu.

```text
{action} {target} trong [[S:DURATION:{duration}]]
```

Kết quả:

```text
bật [[D:đèn học]] [[D:phòng con gái]] [[D:tầng 2]] trong [[S:DURATION:30 phút]]
```

Lúc này, ta đã có một câu hoàn chỉnh về nội dung
nhưng vẫn còn chứa các marker dùng để gán nhãn.

Thuật toán sử dụng Regular Expression để nhận diện
các marker D và S, lấy nội dung và loại entity.

Trong quá trình loại bỏ marker, thuật toán đồng thời
xây dựng chuỗi văn bản sạch và tính vị trí start, end
của từng entity.

Ví dụ, đối với marker đầu tiên:

```text
bật [[D:đèn học]]
```

- Phần văn bản đứng trước marker là "bật ", có 4 ký tự.
- Nội dung entity là "đèn học", có 7 ký tự.
- start = 4.
- end = 4 + 7 = 11.

Sau khi xử lý toàn bộ marker, thu được câu:

```text
bật đèn học phòng con gái tầng 2 trong 30 phút
```

Kết quả gán nhãn:

| Entity | Type | Start | End |
|---|---|---:|---:|
| đèn học | TAG | 4 | 11 |
| phòng con gái | TAG | 12 | 25 |
| tầng 2 | TAG | 26 | 32 |
| 30 phút | DURATION | 39 | 46 |

Intent và template_group được lấy trực tiếp từ template
đã lựa chọn.

Toàn bộ thông tin được tổng hợp thành một object:

```json
{
    "text": "bật đèn học phòng con gái tầng 2 trong 30 phút",
    "intent": "TURN_ON",
    "device_entities": [
        {
            "type": "TAG",
            "text": "đèn học",
            "start": 4,
            "end": 11
        },
        {
            "type": "TAG",
            "text": "phòng con gái",
            "start": 12,
            "end": 25
        },
        {
            "type": "TAG",
            "text": "tầng 2",
            "start": 26,
            "end": 32
        }
    ],
    "schedule_entities": [
        {
            "type": "DURATION",
            "text": "30 phút",
            "start": 39,
            "end": 46
        }
    ],
    "template_group": "on_duration_01"
}
```

Như vậy, thuật toán đã sinh và gán nhãn hoàn chỉnh
một mẫu dữ liệu mà không cần gán nhãn thủ công.

Việc gán nhãn BIO sẽ được thực hiện ở pipeline
tiền xử lý dữ liệu, không phải tại bước này.

### 3.5. Kiểm tra tính hợp lệ và trùng lặp

Do lựa chọn ngẫu nhiên nên có thể xảy ra trường hợp
nhiều mẫu được sinh ra có nội dung giống nhau.

Để giải quyết vấn đề này, sử dụng một Set chung để
lưu các khóa văn bản đã được sinh ra.

Trước khi kiểm tra trùng lặp, chuẩn hóa khóa bằng cách:

- Chuẩn hóa Unicode NFC.
- Không phân biệt chữ hoa và chữ thường.
- Loại bỏ khoảng trắng thừa.

Nếu câu vừa sinh đã tồn tại trong Set thì bỏ qua
và tiếp tục sinh câu khác.

Nếu câu chưa tồn tại và các nhãn, offset đều hợp lệ
thì thêm mẫu vào dataset và thêm khóa vào Set.

Thao tác kiểm tra một phần tử trong Set có độ phức tạp
trung bình O(1), không tính chi phí xử lý chuỗi.

### 3.6. Kiểm soát số lượng mẫu sinh ra

Việc kiểm soát số lượng mẫu được thực hiện bằng
vòng lặp kết hợp với biến đếm.

Ví dụ, family on_duration đã được xác định cần
sinh 450 mẫu.

Thuật toán sử dụng hai biến:

```text
target_count = 450
generated_count = 0
```

Trong đó:

- target_count: Số lượng mẫu cần sinh.
- generated_count: Số mẫu hợp lệ đã sinh thành công.

Mỗi khi sinh được một mẫu hợp lệ và không trùng lặp,
thêm mẫu vào dataset và tăng generated_count lên 1.

Khi generated_count đạt target_count thì dừng sinh
dữ liệu cho family hiện tại và chuyển sang nhóm tiếp theo.

```text
Bắt đầu sinh dữ liệu cho family
              ↓
      Sinh một mẫu dữ liệu
              ↓
   Kiểm tra hợp lệ và trùng lặp
              ↓
     Nếu hợp lệ, thêm vào dataset
     và tăng generated_count
              ↓
      Đã đạt target_count?
          /           \
       Chưa            Rồi
         ↓              ↓
      Sinh tiếp      Kết thúc nhóm
```

Đối với TURN_ON và TURN_OFF, biến đếm được sử dụng
để kiểm soát riêng số lượng mẫu của từng family.

Đối với bốn Intent còn lại, chỉ cần kiểm soát tổng
số mẫu của từng Intent, không kiểm soát riêng family.

Ví dụ, CANCEL_SCHEDULE cần sinh 1000 mẫu thì thuật toán
lựa chọn ngẫu nhiên trong toàn bộ 20 template của Intent
này cho đến khi thu được đủ 1000 mẫu hợp lệ.

### Xử lý template không sinh được mẫu mới

Một số template không chứa placeholder nên chỉ có
thể sinh ra một câu duy nhất.

Ví dụ:

```text
xin chào
bật đi
```

Sau khi những câu này đã xuất hiện trong dataset,
việc tiếp tục sử dụng template đó sẽ tạo ra mẫu trùng lặp.

Do đó, chương trình sử dụng:

```python
MAX_ATTEMPTS = 100
```

Mỗi lượt sử dụng một template, thuật toán thử tối đa
100 lần để sinh được một mẫu không trùng lặp.

- Nếu thành công: lưu mẫu, tăng biến đếm và chuyển
  sang template tiếp theo.
- Nếu cả 100 lần đều thất bại: loại template hiện tại
  khỏi danh sách template đang sử dụng.

Ví dụ:

```text
active_templates = [T1, T2, T3, T4]

T2 không sinh được mẫu mới sau 100 lần thử.

active_templates = [T1, T3, T4]
```

Thuật toán tiếp tục lựa chọn luân phiên các template
còn lại cho đến khi đủ số lượng mẫu.

Việc loại bỏ template chỉ tác động đến danh sách
active_templates, không thay đổi danh sách TEMPLATES gốc.

Nếu tất cả template đều bị loại bỏ mà vẫn chưa sinh
đủ số lượng mẫu yêu cầu thì chương trình báo lỗi và dừng.

Lưu ý: Thất bại 100 lần không đồng nghĩa với việc
template đã hết toàn bộ tổ hợp có thể sinh ra.
khi không thể sinh đủ số mẫu không trùng lặp.

Như vậy:

- Việc lựa chọn ngẫu nhiên tạo ra sự đa dạng dữ liệu.
- Việc sử dụng biến đếm kiểm soát số lượng mẫu
  theo tỷ lệ đã thiết lập.

### 3.7. Hoàn thiện và lưu dataset

Sau khi sinh đủ 10.000 mẫu, thuật toán thực hiện:

- Xáo trộn thứ tự các mẫu dữ liệu.
- Gán ID lần lượt từ ex_000001 đến ex_010000.
- Lưu mỗi object JSON thành một dòng trong file JSONL.
- Thống kê số lượng mẫu theo Intent, family, template
  và độ phủ của các nhãn.

Kết quả được lưu tại:

Để tránh làm hỏng dataset cũ nếu xảy ra lỗi trong
quá trình ghi file, chương trình ghi toàn bộ dữ liệu
vào file tạm:

dataset/data/raw/smarthome_seed.tmp

Sau khi ghi thành công, chương trình sử dụng file tạm
để thay thế file smarthome_seed.jsonl chính thức.

`dataset/data/raw/smarthome_seed.jsonl`

Sau đó, dataset tiếp tục được kiểm tra, phân chia,
chuẩn hóa và sàng lọc bằng các chương trình đã
trình bày ở phần I.

---

## 4. Hạn chế của thuật toán

Mặc dù sử dụng Round Robin để tăng độ phủ template,
kết hợp với lựa chọn ngẫu nhiên để tạo sự đa dạng
về nội dung, thuật toán vẫn có một số hạn chế:

- Không bảo đảm tuyệt đối tất cả template đều sinh
  được mẫu hợp lệ.

- Không bảo đảm tất cả từ khóa trong các danh sách
  giá trị đều được sử dụng.

- Số lần xuất hiện của từng từ khóa có thể không đồng đều.

- Tỷ lệ số lượng TAG thực tế có thể chênh lệch so với
  xác suất được thiết lập.

- Một template có thể bị loại bỏ sau 100 lần thử,
  mặc dù vẫn còn khả năng sinh ra mẫu mới.

- Có thể sinh ra những câu hợp lệ về cấu trúc nhưng
  chưa tự nhiên về ngữ nghĩa.

Ví dụ:

    bật máy bơm nước ở phòng ngủ
    tắt máy lọc nước tại trần nhà

Do đó, sau khi sinh dữ liệu cần thực hiện thống kê,
kiểm tra độ phủ và đánh giá chất lượng dataset.
---

## 5. Tổng kết

Về bản chất, thuật toán kết hợp bốn kỹ thuật:

- Template-based Generation:
  Sinh câu lệnh từ các template được thiết kế trước.

- Controlled Random Sampling:
  Kiểm soát số lượng mẫu theo từng nhóm kết hợp
  lựa chọn ngẫu nhiên các thành phần của câu.

- Automatic Entity Annotation:
  Tự động gán nhãn và tính offset dựa trên marker.

- Round Robin:
  Lựa chọn template theo thứ tự luân phiên nhằm
  tăng độ phủ và cân bằng số lần sử dụng template.

Template chỉ được sử dụng trong quá trình xây dựng
dataset. Sau khi PhoBERT được fine-tune, mô hình sẽ
phân tích trực tiếp câu lệnh của người dùng thay vì
so khớp với các template đã thiết kế.

## 6. Kết quả sinh dữ liệu

### 6.1. Thống kê tổng quan

| Thông số | Kết quả |
|---|---:|
| Tổng số mẫu | 10.000 |
| Tổng số Device Entity (TAG) | 23.016 |
| Tổng số Schedule Entity | 5.553 |
| Số template được sử dụng | 206/206 |
| Độ phủ template | 100% |

### 6.2. Phân bố số lượng mẫu theo Intent

| Intent | Số template | Số mẫu thực tế | Tỷ lệ |
|---|---:|---:|---:|
| TURN_ON | 45 | 3.000 | 30% |
| TURN_OFF | 45 | 3.000 | 30% |
| CANCEL_SCHEDULE | 20 | 1.000 | 10% |
| QUERY_STATUS | 18 | 1.000 | 10% |
| NO_ACTION | 26 | 1.000 | 10% |
| UNKNOWN | 52 | 1.000 | 10% |
| **Tổng** | **206** | **10.000** | **100%** |

Kết quả sinh dữ liệu đáp ứng đúng tỷ lệ phân bố
đã thiết lập trong INTENT_RATIOS.

### 6.3. Phân bố số lượng mẫu theo family

Đối với TURN_ON và TURN_OFF:

| Family TURN_ON | Family TURN_OFF | Số template mỗi family | Số mẫu TURN_ON | Số mẫu TURN_OFF | Tổng số mẫu |
|---|---|---:|---:|---:|---:|
| on_now | off_now | 12 | 900 | 900 | 1.800 |
| on_duration | off_duration | 6 | 450 | 450 | 900 |
| on_delay | off_delay | 6 | 450 | 450 | 900 |
| on_start | off_start | 6 | 450 | 450 | 900 |
| on_end | off_end | 5 | 300 | 300 | 600 |
| on_delay_duration | off_delay_duration | 4 | 150 | 150 | 300 |
| on_start_duration | off_start_duration | 3 | 150 | 150 | 300 |
| on_start_end | off_start_end | 3 | 150 | 150 | 300 |
| **Tổng** | | **45** | **3.000** | **3.000** | **6.000** |

Kết quả đáp ứng đúng tỷ lệ TIME_PATTERN_RATIOS.

Đối với bốn Intent còn lại, chương trình không quy định
riêng số lượng mẫu của từng family.

| Intent | Family | Số template | Số mẫu thực tế |
|---|---|---:|---:|
| CANCEL_SCHEDULE | cancel_general | 8 | Chưa thống kê |
| CANCEL_SCHEDULE | cancel_on_off | 6 | Chưa thống kê |
| CANCEL_SCHEDULE | cancel_time | 6 | Chưa thống kê |
| QUERY_STATUS | query_state | 18 | 1.000 |
| NO_ACTION | no_action_negation | 15 | Chưa thống kê |
| NO_ACTION | no_action_keep | 7 | Chưa thống kê |
| NO_ACTION | no_action_time | 4 | Chưa thống kê |
| UNKNOWN | unknown_general | 20 | Chưa thống kê |
| UNKNOWN | unknown_missing | 10 | Chưa thống kê |
| UNKNOWN | unknown_device | 14 | Chưa thống kê |
| UNKNOWN | unknown_multi_intent | 8 | Chưa thống kê |

### 6.4. Phân bố số lượng TAG trong câu

| Số TAG | Số mẫu | Tỷ lệ |
|---:|---:|---:|
| 0 | 30 | 0,30% |
| 1 | 2.166 | 21,66% |
| 2 | 3.991 | 39,91% |
| 3 | 2.601 | 26,01% |
| 4 | 1.072 | 10,72% |
| 5 | 79 | 0,79% |
| 6 | 47 | 0,47% |
| 7 | 12 | 0,12% |
| 8 | 2 | 0,02% |
| **Tổng** | **10.000** | **100%** |

Sở dĩ có các mẫu chứa nhiều hơn 4 TAG là do một số
template thuộc family unknown_multi_intent chứa
cả {target} và {target2}.

TARGET_TAG_RATIOS quy định xác suất số lượng TAG
trong mỗi target, không phải trong toàn bộ câu lệnh.

Do đó, không thể so sánh trực tiếp bảng thống kê trên
với TARGET_TAG_RATIOS.

### 6.5. Phân bố Schedule Entity

| Loại entity | Số lượng | Tỷ lệ |
|---|---:|---:|
| DURATION | 1.550 | 27,91% |
| SCHEDULED_DELAY | 1.376 | 24,78% |
| SCHEDULED_START_AT | 1.677 | 30,20% |
| SCHEDULED_END_AT | 950 | 17,11% |
| **Tổng** | **5.553** | **100%** |

### 6.6. Đánh giá kết quả

- Sinh đủ 10.000 mẫu theo yêu cầu.
- Đáp ứng đúng tỷ lệ phân bố của 6 Intent.
- Đáp ứng đúng tỷ lệ phân bố của 16 family thuộc
  TURN_ON và TURN_OFF.
- Sử dụng đầy đủ 206/206 template câu lệnh.
- Có đầy đủ 4 loại Schedule Entity.
- Số lượng TAG trong câu đa dạng, từ 0 đến 8 TAG.

Phương pháp Round Robin giúp tăng độ phủ template,
trong khi phương pháp lựa chọn ngẫu nhiên giúp
đa dạng hóa nội dung của các mẫu dữ liệu.

Tuy nhiên, vẫn cần kiểm tra thêm độ phủ của từng từ khóa
trong các danh sách DEVICES, ROOMS, FLOORS, AREAS,
ATTRIBUTES và các danh sách giá trị thời gian.


# IV. THUẬT TOÁN PHÂN CHIA DATASET - 4_split_dataset.py

## 1. Mục tiêu và ý tưởng thuật toán

Sau khi sinh được 10.000 mẫu dữ liệu, cần phân chia thành
3 tập dữ liệu theo tỷ lệ mong muốn:

| Tập dữ liệu | Tỷ lệ | Số mẫu mong muốn |
|---|---:|---:|
| Train | 70% | 7000 |
| Validation | 15% | 1500 |
| Test | 15% | 1500 |

Tuy nhiên, nếu phân chia ngẫu nhiên từng mẫu thì có thể xảy ra
trường hợp các mẫu được sinh từ cùng một template xuất hiện
trong cả tập huấn luyện và tập kiểm thử.

Điều này có thể khiến kết quả đánh giá mô hình cao hơn
khả năng tổng quát hóa thực tế (Data Leakage).

Do đó, ý tưởng của thuật toán là gom 10.000 mẫu dữ liệu
thành 200 nhóm dựa trên nội dung template, sau đó phân bổ
nguyên từng nhóm vào 3 tập Train, Validation và Test.

Có thể hình dung 200 nhóm dữ liệu là 200 khối có kích thước
khác nhau, còn Train, Validation và Test là 3 chiếc hộp.

Nhiệm vụ của thuật toán là đưa toàn bộ 200 khối vào 3 hộp
sao cho số lượng mẫu và các đặc điểm dữ liệu trong mỗi hộp
gần nhất với phân bố mong muốn.

---

## 2. Gom 10.000 mẫu dữ liệu thành 200 nhóm

Ban đầu dự án có 206 template câu lệnh với 206 định danh
template_group khác nhau.

Tuy nhiên, trong đó có 6 cặp template có nội dung giống hệt nhau.

Ví dụ:

```text
on_now_01:  {action} {target}
off_now_01: {action} {target}
```

Hai template này có Intent và định danh khác nhau nhưng
nội dung chuỗi template hoàn toàn giống nhau.

Do đó, các mẫu được sinh từ hai template này cần được
gom vào cùng một nhóm khi phân chia dataset.

### Cách thực hiện

Đầu tiên, duyệt 206 template trong seed_config.py để tự động
xây dựng bảng ánh xạ giữa template_group và nội dung template.

Ví dụ:

```python
template_map = {
    "on_now_01": "{action} {target}",
    "off_now_01": "{action} {target}",
    "on_now_02": "hãy {action} {target}",
    # ...
}
```

Sau đó, duyệt lần lượt 10.000 mẫu dữ liệu.

Với mỗi mẫu, lấy template_group để tra cứu nội dung template
trong bảng ánh xạ vừa tạo.

Sử dụng nội dung template làm key của một Dictionary
có tên là groups.

Nếu key đã tồn tại thì thêm mẫu vào nhóm tương ứng.
Nếu chưa tồn tại thì tạo một nhóm mới.

Ví dụ:

```python
groups = {
    "{action} {target}": [
        sample1,
        sample2,
        sample3
    ],

    "hãy {action} {target}": [
        sample4,
        sample5
    ],

    # ...
}
```

Do có 6 cặp template trùng nội dung nên kết quả thu được:

206 - 6 = 200 nhóm.

Như vậy, groups là cấu trúc dữ liệu chính chứa toàn bộ
10.000 mẫu, được tổ chức thành 200 nhóm template.

Lưu ý:

- Chỉ gom nhóm, không xóa bất kỳ mẫu dữ liệu nào.
- Các template được so sánh trực tiếp về nội dung chuỗi,
  không sử dụng AI hay phân tích ngữ nghĩa.
- 27 family phục vụ việc quản lý và sinh dữ liệu,
  không phải tiêu chí gom nhóm khi phân chia dataset.

---

## 3. Ý tưởng phân bổ 200 nhóm vào 3 tập dữ liệu

Thay vì phân chia từng mẫu riêng lẻ, thuật toán lần lượt
đưa nguyên từng nhóm vào một trong 3 hộp:

- Train.
- Validation.
- Test.

Ví dụ, nhóm A chứa 150 mẫu. Nếu thuật toán quyết định
đưa nhóm A vào Train thì toàn bộ 150 mẫu đều được đưa
vào Train, không được chia nhỏ nhóm.

Quá trình này tiếp tục cho đến khi toàn bộ 200 nhóm
được phân bổ hết vào 3 hộp.

Tuy nhiên, có hai vấn đề cần giải quyết:

- Nên xử lý nhóm nào trước?
- Khi xử lý một nhóm, nên đưa nhóm đó vào hộp nào?

### 3.1. Xác định thứ tự xử lý các nhóm

Thuật toán ưu tiên xử lý những nhóm chứa nhiều mẫu trước.

Nguyên nhân là các nhóm lớn khó phân bổ hơn khi các hộp
đã gần đạt số lượng mong muốn.

Các nhóm nhỏ được xử lý sau sẽ giúp điều chỉnh sai lệch
linh hoạt hơn.

Ví dụ:

| Nhóm | Số mẫu |
|---|---:|
| A | 100 |
| B | 200 |
| C | 50 |
| D | 150 |

Nếu chỉ sắp xếp giảm dần theo số lượng mẫu thì thứ tự
xử lý luôn là:

```text
B → D → A → C
```

Tuy nhiên, để có thể thử nhiều phương án phân chia khác nhau,
thuật toán nhân số lượng mẫu của mỗi nhóm với một hệ số
ngẫu nhiên trong khoảng từ 0.5 đến 1.5.

Công thức tính giá trị ưu tiên:

priority = số lượng mẫu × random.uniform(0.5, 1.5)

Ví dụ:

| Nhóm | Số mẫu | Hệ số ngẫu nhiên | Giá trị ưu tiên |
|---|---:|---:|---:|
| A | 100 | 1.4 | 140 |
| B | 200 | 0.6 | 120 |
| C | 50 | 1.2 | 60 |
| D | 150 | 1.3 | 195 |

Sau khi sắp xếp giảm dần theo giá trị ưu tiên,
thứ tự xử lý trở thành:

```text
D → A → B → C
```

Việc nhân với hệ số ngẫu nhiên không làm thay đổi
số lượng mẫu thực tế của mỗi nhóm mà chỉ thay đổi
giá trị dùng để sắp xếp.

Như vậy, thuật toán vẫn có xu hướng ưu tiên các nhóm lớn,
nhưng thứ tự xử lý có thể khác nhau trong mỗi lần thử.

### 3.2. Quyết định đưa nhóm vào hộp nào

Khi duyệt đến một nhóm, thuật toán không đưa nhóm đó
vào một hộp ngẫu nhiên.

Thay vào đó, thuật toán dựa vào điểm sai lệch của
từng hộp để đưa ra quyết định.

Cụ thể, trước khi thực sự đưa nhóm vào một hộp,
thuật toán giả lập việc đưa nhóm đó vào lần lượt
cả 3 hộp và tính điểm sai lệch trước và sau khi thêm.

Ví dụ, đang xử lý nhóm A chứa 150 mẫu:

| Hộp | Điểm trước khi thêm | Điểm sau khi thêm | Mức thay đổi |
|---|---:|---:|---:|
| Train | 15 | 12 | -3 |
| Validation | 10 | 4 | -6 |
| Test | 8 | 9 | +1 |

Trong trường hợp này, nếu đưa nhóm A vào Validation
thì điểm sai lệch giảm được 6 điểm, nhiều hơn so với
khi đưa vào Train hoặc Test.

Do đó, thuật toán đưa toàn bộ 150 mẫu vào Validation,
sau đó cập nhật thống kê của Validation.

Công thức xác định mức thay đổi điểm:

delta = score_after - score_before

Thuật toán lựa chọn hộp có delta nhỏ nhất.

Nếu việc đưa nhóm vào cả 3 hộp đều làm tăng điểm
sai lệch thì chọn hộp có mức tăng ít nhất.

Lưu ý: Khi giả lập, thuật toán chỉ cộng thử các số liệu
thống kê của nhóm vào thống kê của từng hộp để tính điểm,
chưa thực sự đưa các mẫu vào hộp.

Chỉ sau khi xác định được hộp phù hợp nhất thì mới
đưa toàn bộ nhóm vào hộp đó.

Đây chính là ý tưởng của thuật toán tham lam
(Greedy Algorithm): tại mỗi bước, lựa chọn phương án
tốt nhất tại thời điểm hiện tại.

---

## 4. Xây dựng công thức tính điểm sai lệch

Để đánh giá một hộp đang lệch bao xa so với phân bố
mong muốn, thuật toán xây dựng một hàm tính điểm sai lệch.

Trước tiên, thực hiện thống kê toàn bộ dataset và
từng nhóm template theo các đặc điểm:

- Tổng số mẫu.
- Số mẫu thuộc từng Intent.
- Số mẫu chứa 0, 1, 2,..., 8 TAG.
- Số entity thuộc từng loại Schedule Entity.
- Số mẫu không chứa thông tin thời gian.

Dựa vào kết quả thống kê toàn bộ dataset, nhân số lượng
của từng đặc điểm với tỷ lệ 70%, 15%, 15% để xác định
số lượng mong muốn của từng hộp.

Ví dụ:

| Đặc điểm | Dataset | Train | Validation | Test |
|---|---:|---:|---:|---:|
| Tổng số mẫu | 10000 | 7000 | 1500 | 1500 |
| TURN_ON | 3000 | 2100 | 450 | 450 |
| TURN_OFF | 3000 | 2100 | 450 | 450 |
| CANCEL_SCHEDULE | 1000 | 700 | 150 | 150 |
| QUERY_STATUS | 1000 | 700 | 150 | 150 |
| NO_ACTION | 1000 | 700 | 150 | 150 |
| UNKNOWN | 1000 | 700 | 150 | 150 |
| DURATION | 1550 | 1085 | 232.5 | 232.5 |
| SCHEDULED_DELAY | 1376 | 963.2 | 206.4 | 206.4 |
| SCHEDULED_START_AT | 1677 | 1173.9 | 251.55 | 251.55 |
| SCHEDULED_END_AT | 950 | 665 | 142.5 | 142.5 |
| Câu chứa 0 TAG | 30 | 21 | 4.5 | 4.5 |
| Câu chứa 1 TAG | 2166 | 1516.2 | 324.9 | 324.9 |
| Câu chứa 2 TAG | 3991 | 2793.7 | 598.65 | 598.65 |

Các đặc điểm còn lại được tính tương tự.

Các số lượng mong muốn không cần làm tròn vì chúng
chỉ được sử dụng làm mục tiêu để tính điểm sai lệch.

### 4.1. Ý tưởng xây dựng công thức

Đối với mỗi đặc điểm, cần xác định mức độ chênh lệch
giữa số lượng hiện tại và số lượng mong muốn.

Nếu chỉ lấy hiệu giữa hai giá trị thì sẽ khó so sánh
các đặc điểm có quy mô khác nhau.

Ví dụ:

| Mong muốn | Hiện tại | Số lượng thiếu | Sai lệch tương đối |
|---:|---:|---:|---:|
| 7000 | 6300 | 700 | 10% |
| 100 | 90 | 10 | 10% |

Mặc dù số lượng thiếu khác nhau nhưng cả hai đều
lệch 10% so với mục tiêu.

Do đó, sử dụng công thức tính sai lệch tương đối:

$$
Error_i = \frac{Actual_i - Expected_i}{Expected_i}
$$

Trong đó:

- Actual: Số lượng hiện tại.
- Expected: Số lượng mong muốn.

Tiếp theo, bình phương giá trị sai lệch để các sai lệch
âm và dương không triệt tiêu nhau khi cộng lại,
đồng thời phạt nặng hơn những sai lệch lớn.

Để tránh chia cho 0 hoặc mẫu số quá nhỏ, công thức
được điều chỉnh thành:

$$
Error_i^2 =
\left(
\frac{Actual_i - Expected_i}{\max(Expected_i, 1)}
\right)^2
$$

### 4.2. Cải tiến công thức bằng trọng số

Không phải tất cả các đặc điểm đều có mức độ
quan trọng như nhau.

Ví dụ, dự án ưu tiên việc kiểm soát tổng số mẫu
và phân bố Intent hơn phân bố số lượng TAG.

Do đó, mỗi đặc điểm được gán một trọng số riêng.

| Đặc điểm | Trọng số |
|---|---:|
| Tổng số mẫu | 5 |
| Mỗi Intent | 3 |
| Mỗi loại Schedule Entity | 2 |
| Mỗi mức số lượng TAG | 1 |
| Số câu không chứa thời gian | 1 |

Các trọng số này được thiết lập thủ công dựa trên
mức độ ưu tiên của người thiết kế, không được tính
tự động bằng một công thức nào.

Công thức tính điểm sai lệch cuối cùng của một đặc điểm:

$$
Score_i = w_i \times
\left(
\frac{Actual_i - Expected_i}{\max(Expected_i, 1)}
\right)^2
$$

Trong đó w_i là trọng số của đặc điểm thứ i.

### 4.3. Tính tổng điểm sai lệch của một hộp

Có thể hình dung mỗi hộp có một bảng thống kê
gồm các cột: đặc điểm, mong muốn, hiện tại và trọng số.

Ví dụ, tại một thời điểm trong quá trình phân chia,
tập Train có thống kê như sau:

| Đặc điểm | Mong muốn | Hiện tại | Trọng số |
|---|---:|---:|---:|
| Tổng số mẫu | 7000 | 6300 | 5 |
| TURN_ON | 2100 | 1680 | 3 |
| DURATION | 1085 | 1085 | 2 |
| Câu chứa 1 TAG | 1516.2 | 1200 | 1 |

Tính điểm sai lệch của từng đặc điểm:

- Tổng số mẫu:

  `5 × [(6300 - 7000) / 7000]² = 0.05`

- TURN_ON:

  `3 × [(1680 - 2100) / 2100]² = 0.12`

- DURATION:

  `2 × [(1085 - 1085) / 1085]² = 0`

- Câu chứa 1 TAG:

  `1 × [(1200 - 1516.2) / 1516.2]² ≈ 0.0435`

Cộng các điểm sai lệch lại:

`Score_train = 0.05 + 0.12 + 0 + 0.0435 = 0.2135`

Ví dụ trên chỉ xét 4 đặc điểm để minh họa.
Trong thực tế, thuật toán tính trên toàn bộ các
đặc điểm đã thống kê.

Công thức tổng quát:

$$
Score_{split} =
\sum_{i=1}^{n}
w_i
\left(
\frac{Actual_i - Expected_i}{\max(Expected_i, 1)}
\right)^2
$$

Điểm sai lệch càng nhỏ thì phân bố dữ liệu trong hộp
càng gần với phân bố mong muốn.

---

## 5. Đánh giá và lựa chọn phương án phân chia tốt nhất

Sau khi phân bổ hết 200 nhóm vào 3 hộp,
ta thu được một phương án phân chia hoàn chỉnh.

Do thứ tự xử lý các nhóm ảnh hưởng trực tiếp đến
kết quả phân chia, thuật toán thực hiện lại toàn bộ
quá trình trên 100 lần.

Mỗi lần thử:

- Khởi tạo lại 3 hộp rỗng.
- Tạo lại các hệ số ngẫu nhiên để xác định thứ tự xử lý.
- Lần lượt phân bổ toàn bộ 200 nhóm dựa vào hàm tính
  điểm sai lệch.
- Kiểm tra tính hợp lệ của phương án.
- Tính điểm cuối cùng nếu phương án hợp lệ.

### 5.1. Điều kiện loại bỏ một phương án

Trước khi tính điểm cuối cùng, thuật toán kiểm tra
độ phủ nhãn của từng tập Train, Validation và Test.

Mỗi tập phải đáp ứng đầy đủ các điều kiện:

- Có đủ 6 Intent.
- Có đủ 4 loại Schedule Entity.
- Có ít nhất 1 mẫu không chứa TAG.
- Có ít nhất 1 mẫu chứa TAG.
- Có ít nhất 1 mẫu không chứa thông tin thời gian.

Chỉ cần một trong 3 tập không đáp ứng một trong các
điều kiện trên thì loại bỏ toàn bộ phương án.

Ví dụ, một phương án phân chia có tỷ lệ rất gần
70-15-15 nhưng tập Test không có mẫu UNKNOWN
thì phương án đó vẫn bị loại.

### 5.2. Tính điểm cuối cùng của một phương án

Đối với các phương án hợp lệ, thuật toán tính
điểm sai lệch cuối cùng của từng hộp.

Sau đó cộng điểm sai lệch của cả 3 hộp:

$$
Score_{total} =
Score_{train} +
Score_{validation} +
Score_{test}
$$

Ví dụ:

| Tập dữ liệu | Điểm sai lệch cuối cùng |
|---|---:|
| Train | 0.12 |
| Validation | 0.25 |
| Test | 0.18 |
| Tổng | 0.55 |

Như vậy, phương án này có điểm cuối cùng là 0.55.

### 5.3. Lựa chọn phương án tốt nhất

Sau mỗi lần thử hợp lệ, so sánh điểm của phương án
vừa tìm được với điểm tốt nhất trước đó.

Ví dụ:

| Lần thử | Độ phủ nhãn | Điểm cuối cùng | Xử lý |
|---:|---|---:|---|
| 1 | Đạt | 0.55 | Lưu phương án |
| 2 | Đạt | 0.48 | Thay thế phương án 1 |
| 3 | Không đạt | - | Loại bỏ |
| 4 | Đạt | 0.62 | Giữ phương án 2 |
| 5 | Đạt | 0.31 | Thay thế phương án 2 |
| ... | ... | ... | ... |

Sau 100 lần thử, chọn phương án hợp lệ có tổng
điểm sai lệch nhỏ nhất.

Nếu không tìm được phương án hợp lệ nào thì
chương trình báo lỗi và dừng.

Lưu ý:

- Không nhất thiết thu được 100 phương án hợp lệ.
- Phương án được chọn là phương án tốt nhất tìm được
  trong 100 lần thử, không phải phương án tối ưu tuyệt đối.
- Tỷ lệ 70-15-15 chỉ là mục tiêu, không bắt buộc phải
  chia đúng tuyệt đối 7000-1500-1500 mẫu.

---

## 6. Kiểm tra và lưu kết quả phân chia

Sau khi lựa chọn được phương án tốt nhất, thuật toán
xáo trộn thứ tự các mẫu trong từng tập và thực hiện
kiểm tra Data Leakage lần cuối.

Sử dụng các cấu trúc dữ liệu Set để kiểm tra:

- Không có ID trùng lặp trong cùng một tập
  hoặc giữa các tập.
- Không có text trùng lặp trong cùng một tập
  hoặc giữa các tập.
- Không có template_group xuất hiện ở nhiều tập.
- Không có nội dung template xuất hiện ở nhiều tập.
- Tổng số mẫu của 3 tập vẫn bằng 10.000.
- Tập hợp ID sau khi chia giống tập hợp ID ban đầu.

Sau khi kiểm tra thành công, chương trình thống kê:

- Số phương án hợp lệ trong 100 lần thử.
- Điểm sai lệch của phương án tốt nhất.
- Số lượng và tỷ lệ mẫu của từng tập.
- Số template_group trong từng tập.
- Phân bố số lượng mẫu theo 6 Intent.
- Phân bố số lượng mẫu chứa từ 0 đến 8 TAG.
- Số lượng entity theo 4 loại Schedule Entity.
- Số mẫu không chứa thông tin thời gian.

Kết quả được lưu tại:

```text
dataset/data/splits/
├── train.jsonl
├── validation.jsonl
└── test.jsonl
```

Chương trình không thay đổi nội dung, ID hoặc nhãn
của các mẫu dữ liệu ban đầu.

---

## 7. Tổng kết ý tưởng thuật toán

Về bản chất, thuật toán coi 200 nhóm template là
200 khối dữ liệu không thể chia nhỏ và thực hiện
phân bổ các khối vào 3 hộp Train, Validation và Test.

Thuật toán kết hợp 4 kỹ thuật chính:

- Group-based Splitting:
  Gom nhóm và phân chia theo nội dung template
  nhằm hạn chế Data Leakage.

- Greedy Algorithm:
  Tại mỗi bước, đưa nhóm vào hộp giúp giảm điểm
  sai lệch nhiều nhất hoặc làm tăng ít nhất.

- Weighted Squared Relative Error:
  Tính điểm sai lệch tương đối bình phương có trọng số
  để đánh giá sự cân bằng của dữ liệu.

- Randomized Multi-start Search:
  Thay đổi thứ tự xử lý các nhóm và thử 100 phương án
  để tăng khả năng tìm được kết quả tốt hơn.

Hạn chế của thuật toán:

- Không bảo đảm tỷ lệ phân chia chính xác tuyệt đối.
- Không bảo đảm tìm được phương án tối ưu toàn cục.
- Không loại bỏ hoàn toàn sự tương đồng giữa những
  template có nội dung chuỗi khác nhau.
- Không kiểm soát riêng phân bố của từng family
  hoặc từng từ khóa trong dữ liệu.

## 8. Kết quả chạy thuật toán phân chia dataset

### 8.1. Thống kê quá trình tìm kiếm phương án

| Thông số | Kết quả |
|---|---:|
| Tổng số mẫu ban đầu | 10000 |
| Số template | 206 |
| Số nhóm nội dung template | 200 |
| RANDOM_SEED | 42 |
| Số lần thử | 100 |
| Số phương án hợp lệ | 100 |
| Số phương án bị loại | 0 |
| Phương án được chọn | Lần thử thứ 53 |
| Best split score | 2.360151 |

Cả 100 phương án đều đáp ứng các điều kiện về độ phủ
nhãn. Trong đó, phương án thứ 53 có tổng điểm sai lệch
nhỏ nhất nên được lựa chọn.

### 8.2. Thống kê 10 phương án tốt nhất

| Xếp hạng | Lần thử | Train | Validation | Test | Tổng điểm sai lệch |
|---:|---:|---:|---:|---:|---:|
| 1 | 53 | 6654 | 1666 | 1680 | 2.360151 |
| 2 | 27 | 6679 | 1679 | 1642 | 2.711764 |
| 3 | 51 | 6585 | 1786 | 1629 | 2.836776 |
| 4 | 33 | 6607 | 1701 | 1692 | 2.895431 |
| 5 | 6 | 6598 | 1699 | 1703 | 2.906303 |
| 6 | 59 | 6560 | 1709 | 1731 | 3.028354 |
| 7 | 8 | 6537 | 1759 | 1704 | 3.048508 |
| 8 | 45 | 6513 | 1693 | 1794 | 3.087882 |
| 9 | 24 | 6580 | 1678 | 1742 | 3.103503 |
| 10 | 13 | 6578 | 1691 | 1731 | 3.165758 |

### 8.3. Thống kê tổng quan phương án được chọn

| Đặc điểm | Train | Validation | Test | Tổng |
|---|---:|---:|---:|---:|
| Số mẫu mong muốn | 7000 | 1500 | 1500 | 10000 |
| Số mẫu thực tế | 6654 | 1666 | 1680 | 10000 |
| Chênh lệch số mẫu | -346 | +166 | +180 | 0 |
| Tỷ lệ mục tiêu | 70% | 15% | 15% | 100% |
| Tỷ lệ thực tế | 66.54% | 16.66% | 16.80% | 100% |
| Số template_group | 141 | 33 | 32 | 206 |
| Số nhóm nội dung template | 139 | 31 | 30 | 200 |
| Tổng số TAG | 15359 | 3832 | 3825 | 23016 |
| Tổng số Schedule Entity | 4026 | 757 | 770 | 5553 |

### 8.4. Điểm sai lệch của phương án được chọn

| Tập dữ liệu | Điểm sai lệch |
|---|---:|
| Train | 0.2029568543 |
| Validation | 1.2207379028 |
| Test | 0.9364566647 |
| Tổng | 2.3601514218 |

### 8.5. Phân bố Intent

| Intent | Train | Validation | Test | Tổng |
|---|---:|---:|---:|---:|
| TURN_ON | 1905 | 570 | 525 | 3000 |
| TURN_OFF | 1968 | 487 | 545 | 3000 |
| CANCEL_SCHEDULE | 700 | 150 | 150 | 1000 |
| QUERY_STATUS | 665 | 167 | 168 | 1000 |
| NO_ACTION | 690 | 155 | 155 | 1000 |
| UNKNOWN | 726 | 137 | 137 | 1000 |
| Tổng | 6654 | 1666 | 1680 | 10000 |

Tỷ lệ Intent trong từng tập:

| Intent | Mục tiêu | Train | Validation | Test |
|---|---:|---:|---:|---:|
| TURN_ON | 30% | 28.63% | 34.21% | 31.25% |
| TURN_OFF | 30% | 29.58% | 29.23% | 32.44% |
| CANCEL_SCHEDULE | 10% | 10.52% | 9.00% | 8.93% |
| QUERY_STATUS | 10% | 9.99% | 10.02% | 10.00% |
| NO_ACTION | 10% | 10.37% | 9.30% | 9.23% |
| UNKNOWN | 10% | 10.91% | 8.22% | 8.15% |

### 8.6. Phân bố số lượng mẫu theo family

| Family | Train | Validation | Test | Tổng |
|---|---:|---:|---:|---:|
| on_now | 450 | 225 | 225 | 900 |
| on_duration | 300 | 75 | 75 | 450 |
| on_delay | 300 | 75 | 75 | 450 |
| on_start | 225 | 75 | 150 | 450 |
| on_end | 180 | 120 | 0 | 300 |
| on_delay_duration | 150 | 0 | 0 | 150 |
| on_start_duration | 150 | 0 | 0 | 150 |
| on_start_end | 150 | 0 | 0 | 150 |
| off_now | 525 | 150 | 225 | 900 |
| off_duration | 300 | 75 | 75 | 450 |
| off_delay | 300 | 75 | 75 | 450 |
| off_start | 300 | 150 | 0 | 450 |
| off_end | 180 | 0 | 120 | 300 |
| off_delay_duration | 113 | 37 | 0 | 150 |
| off_start_duration | 100 | 0 | 50 | 150 |
| off_start_end | 150 | 0 | 0 | 150 |
| cancel_general | 300 | 100 | 0 | 400 |
| cancel_on_off | 200 | 50 | 50 | 300 |
| cancel_time | 200 | 0 | 100 | 300 |
| query_state | 665 | 167 | 168 | 1000 |
| no_action_negation | 382 | 78 | 116 | 576 |
| no_action_keep | 193 | 39 | 39 | 271 |
| no_action_time | 115 | 38 | 0 | 153 |
| unknown_general | 14 | 4 | 2 | 20 |
| unknown_missing | 7 | 1 | 2 | 10 |
| unknown_device | 484 | 88 | 44 | 616 |
| unknown_multi_intent | 221 | 44 | 89 | 354 |
| Tổng | 6654 | 1666 | 1680 | 10000 |

### 8.7. Phân bố số lượng TAG trong câu

| Số TAG | Train | Validation | Test | Tổng |
|---:|---:|---:|---:|---:|
| 0 | 21 | 5 | 4 | 30 |
| 1 | 1444 | 356 | 366 | 2166 |
| 2 | 2631 | 678 | 682 | 3991 |
| 3 | 1737 | 421 | 443 | 2601 |
| 4 | 721 | 185 | 166 | 1072 |
| 5 | 53 | 13 | 13 | 79 |
| 6 | 37 | 5 | 5 | 47 |
| 7 | 9 | 2 | 1 | 12 |
| 8 | 1 | 1 | 0 | 2 |
| Tổng | 6654 | 1666 | 1680 | 10000 |

### 8.8. Phân bố Schedule Entity

| Loại entity | Train | Validation | Test | Tổng |
|---|---:|---:|---:|---:|
| DURATION | 1163 | 187 | 200 | 1550 |
| SCHEDULED_DELAY | 951 | 225 | 200 | 1376 |
| SCHEDULED_START_AT | 1202 | 225 | 250 | 1677 |
| SCHEDULED_END_AT | 710 | 120 | 120 | 950 |
| Tổng | 4026 | 757 | 770 | 5553 |

Số lượng mẫu không chứa thông tin thời gian:

| Train | Validation | Test | Tổng |
|---:|---:|---:|---:|
| 3441 | 946 | 960 | 5347 |

### 8.9. Kiểm tra tính hợp lệ

| Điều kiện | Kết quả |
|---|---|
| Đủ 6 Intent trong mỗi tập | Đạt |
| Đủ 4 loại Schedule Entity trong mỗi tập | Đạt |
| Có mẫu chứa TAG trong mỗi tập | Đạt |
| Có mẫu không chứa TAG trong mỗi tập | Đạt |
| Có mẫu không chứa thời gian trong mỗi tập | Đạt |
| Không trùng ID | Đạt |
| Không trùng text | Đạt |
| Không trùng template_group giữa các tập | Đạt |
| Không trùng nội dung template giữa các tập | Đạt |
| Không làm mất mẫu dữ liệu | Đạt |

### 8.10. Nhận xét kết quả

Thuật toán đã phân chia thành công 10000 mẫu thuộc
200 nhóm nội dung template vào 3 tập dữ liệu.

Kết quả đáp ứng tất cả các ràng buộc cứng, tuy nhiên
vẫn tồn tại một số hạn chế:

- Tỷ lệ phân chia thực tế là 66.54% - 16.66% - 16.80%,
  chưa đạt chính xác tỷ lệ mục tiêu 70% - 15% - 15%.

- Một số family chỉ xuất hiện trong tập Train:
  + on_delay_duration
  + on_start_duration
  + on_start_end
  + off_start_end

- Tập Validation và Test có điểm sai lệch lớn hơn
  đáng kể so với tập Train.

Nguyên nhân là thuật toán kiểm soát phân bố của
từng loại Schedule Entity, nhưng không kiểm soát
riêng phân bố của từng family hoặc các tổ hợp
Schedule Entity trong cùng một câu.

Phương án thứ 53 là phương án tốt nhất tìm được
trong 100 lần thử, không phải phương án tối ưu
tuyệt đối.

# V. CHUẨN HÓA DATASET - 5_normalize_dataset.py

## 1. Mục tiêu

Khi đưa một câu qua VnCoreNLP để phân đoạn từ, ngoài
việc ghép các âm tiết bằng dấu "_", VnCoreNLP còn
chuẩn hóa lại cách đặt dấu thanh trong tiếng Việt.

Ví dụ:

- hòa → hoà
- hủy → huỷ
- xóa → xoá

Do đó, cần chuẩn hóa trước toàn bộ 10000 mẫu dữ liệu
để thống nhất với kết quả xử lý của VnCoreNLP.

Tuy nhiên, việc chuẩn hóa phải đảm bảo không làm sai
character offset (start, end) của các Entity đã được
gán nhãn trước đó.

## 2. Ý tưởng và cách thực hiện

Đầu tiên, duyệt lần lượt từng mẫu trong 3 tập Train,
Validation và Test, đưa text của mỗi mẫu qua VnCoreNLP.

Ví dụ:

- Text ban đầu: "bật điều hòa phòng khách"
- Sau phân đoạn: "bật điều_hoà phòng_khách"
- Text chuẩn hóa: "bật điều hoà phòng khách"

Chương trình chỉ lấy text đã được chuẩn hóa
(segmented.original), không lấy text chứa dấu "_".

Sau khi thu được text mới, cần kiểm tra xem sự thay
đổi này có an toàn hay không.

### 2.1. Kiểm tra sự thay đổi

Ý tưởng là chỉ cho phép thay đổi vị trí đặt dấu thanh
trong cùng một âm tiết, không cho phép thêm, bớt hoặc
thay đổi nội dung ký tự.

Đầu tiên, kiểm tra:

- Độ dài của cả câu không thay đổi.
- Số lượng âm tiết không thay đổi.
- Độ dài của từng âm tiết tương ứng không thay đổi.

Tiếp theo, cần kiểm tra nội dung của từng âm tiết.

Để làm được việc này, sử dụng Unicode NFD để phân rã
ký tự tiếng Việt, sau đó tách mỗi âm tiết thành 2 phần:

- Chuỗi ký tự cơ sở (base_text).
- Danh sách dấu thanh (tones).

Ví dụ:

"hòa" → h + o + dấu huyền + a
"hoà" → h + o + a + dấu huyền

Sau khi tách:

| Âm tiết | Base text | Tones |
|---|---|---|
| hòa | hoa | Huyền |
| hoà | hoa | Huyền |

Như vậy, chỉ cần so sánh base_text và danh sách tones
của từng cặp âm tiết trước và sau chuẩn hóa.

Nếu cả hai đều giống nhau thì chấp nhận sự thay đổi.

| Ban đầu | Sau thay đổi | Kết quả |
|---|---|---|
| hòa | hoà | Chấp nhận |
| hủy | huỷ | Chấp nhận |
| hòa | hoa | Không chấp nhận |
| hòa | hóa | Không chấp nhận |
| hòa | hòe | Không chấp nhận |

Lưu ý: Chỉ tách 5 dấu thanh (sắc, huyền, hỏi, ngã, nặng),
không loại bỏ các dấu cấu tạo nguyên âm như dấu mũ,
dấu râu và dấu trăng.

### 2.2. Cập nhật lại nội dung Entity

Sau khi xác định text mới hợp lệ, cần cập nhật nội dung
text của các Device Entity và Schedule Entity.

Ví dụ:

| Đặc điểm | Trước chuẩn hóa | Sau chuẩn hóa |
|---|---|---|
| Text Entity | điều hòa | điều hoà |
| Start | 4 | 4 |
| End | 12 | 12 |

Do độ dài và ranh giới âm tiết không thay đổi nên
không cần tính lại start và end.

Chỉ cần sử dụng offset cũ để lấy nội dung Entity mới:

```python
new_entity_text = new_text[start:end]
```

Trước khi cập nhật, chương trình cũng kiểm tra offset
ban đầu và sự thay đổi bên trong từng Entity bằng
chính thuật toán kiểm tra ở trên.

Sau đó cập nhật text của Entity và text của sample.

Toàn bộ các thông tin khác như ID, Intent, loại Entity,
start, end và template_group đều được giữ nguyên.

## 3. Kiểm tra toàn bộ Dataset sau chuẩn hóa

Cứ tiếp tục quá trình trên cho đến khi xử lý hết
10000 mẫu trong 3 tập dữ liệu.

Toàn bộ kết quả được lưu tạm trong RAM, chưa ghi đè
vào các file Dataset.

Sau đó kiểm tra:

- Không có mẫu nào gặp lỗi trong quá trình chuẩn hóa.
- Không bị mất mẫu dữ liệu.
- Không trùng ID.
- Không trùng nội dung text trong cùng một tập
  hoặc giữa các tập.

Việc kiểm tra trùng text là cần thiết vì hai câu
ban đầu khác nhau về cách đặt dấu thanh có thể trở
thành giống hệt nhau sau khi chuẩn hóa.

Nếu phát hiện bất kỳ lỗi nào thì chương trình dừng
và không ghi đè Dataset.

## 4. Sao lưu và lưu Dataset

Nếu tất cả các bước kiểm tra đều thành công,
chương trình sao chép thư mục splits sang
splits_backup để lưu lại Dataset trước chuẩn hóa.

Sau đó tạo 3 file .tmp chứa dữ liệu mới rồi lần lượt
thay thế các file trong splits.

Cấu trúc thư mục sau khi chạy:

```text
dataset/data/
├── splits_backup/    # Trước chuẩn hóa
│   ├── train.jsonl
│   ├── validation.jsonl
│   └── test.jsonl
│
└── splits/           # Sau chuẩn hóa
    ├── train.jsonl
    ├── validation.jsonl
    └── test.jsonl
```

Bước chuẩn hóa không làm thay đổi số lượng mẫu
hay cách phân chia dữ liệu giữa 3 tập.

Nếu splits_backup đã tồn tại thì chương trình báo lỗi,
không ghi đè bản sao lưu cũ.

## 5. Thống kê kết quả chuẩn hóa

Thực hiện tái tạo kết quả chuẩn hóa trên 10000 mẫu
trong splits_backup dựa trên các quy tắc thay đổi
dấu thanh quan sát được khi đối chiếu với splits.

### 5.1. Thống kê số lượng mẫu

| Đặc điểm | Train | Validation | Test | Tổng |
|---|---:|---:|---:|---:|
| Tổng số mẫu | 6654 | 1666 | 1680 | 10000 |
| Số mẫu thay đổi | 757 | 205 | 163 | 1125 |
| Số mẫu không thay đổi | 5897 | 1461 | 1517 | 8875 |
| Tỷ lệ thay đổi | 11.38% | 12.30% | 9.70% | 11.25% |
| Số Entity thay đổi text | 296 | 61 | 65 | 422 |

Như vậy, theo kết quả tái tạo, có 1125 mẫu (11.25%)
cần thay đổi vị trí đặt dấu thanh.

### 5.2. Thống kê các dạng thay đổi

| Trước chuẩn hóa | Sau chuẩn hóa | Train | Validation | Test | Tổng |
|---|---|---:|---:|---:|---:|
| hòa | hoà | 296 | 61 | 65 | 422 |
| hủy | huỷ | 438 | 50 | 50 | 538 |
| xóa | xoá | 50 | 100 | 50 | 200 |
| Tổng | | 784 | 211 | 165 | 1160 |

Số lần thay đổi âm tiết lớn hơn số mẫu thay đổi
vì trong một câu có thể chứa nhiều âm tiết cần
chuẩn hóa.

### 5.3. Kiểm chứng kết quả

Đối chiếu trực tiếp dữ liệu trước chuẩn hóa với
9861 mẫu còn lại trong Dataset hiện tại:

- Có 1112 mẫu thay đổi text.
- Có 8749 mẫu không thay đổi text.
- Có 417 Entity thay đổi text.
- Không có mẫu nào vi phạm điều kiện thay đổi an toàn.
- Không có sự thay đổi character offset.
- Không có ID hoặc text trùng lặp.
- Không có mẫu nào bị chuyển sang tập khác.

Kết quả tái tạo khớp hoàn toàn với 9861 mẫu
có thể đối chiếu.

Lưu ý: Thống kê trên 10000 mẫu là kết quả tái tạo
từ các quy tắc thay đổi dấu thanh, chưa phải kết quả
chạy lại trực tiếp VnCoreNLP. Còn 139 mẫu đã bị loại
ở bước xử lý sau nên không thể đối chiếu trực tiếp.

