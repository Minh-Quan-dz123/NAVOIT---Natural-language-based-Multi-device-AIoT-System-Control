# Cấu trúc thư mục PhoBERTSmartHome

```
PhoBERTSmartHome/
├── docs.txt
├── PhoBERTSmartHome_guide.md
├── nlp/
│   ├── __init__.py
│   └── model.py
├── preprocessing/
│   ├── getdata/
│   │   ├── dataloader.py
│   │   ├── dataset.py
│   │   └── init.py
│   ├── init.py
│   ├── label_alignment.py
│   ├── phobert_tokenizer.py
│   └── word_segment.py
├── scripts/
│   └── test_dataset_pipeline.py
└── vn_corenlp/
    └── download_vncorenlp.py
```

# I. TÌM HIỂU MÔ HÌNH PhoBERT

## 1. Giới thiệu mô hình PhoBERT

PhoBERT là mô hình ngôn ngữ được VinAI Research phát triển dành riêng cho tiếng Việt, dựa trên kiến trúc RoBERTa - một phiên bản cải tiến phương pháp tiền huấn luyện của BERT.

Dự án sử dụng phiên bản PhoBERT-base-v2:

```python
MODEL_NAME = "vinai/phobert-base-v2"
```

PhoBERT-base-v2 có khoảng 135 triệu tham số, được pre-train trên khoảng 140 GB dữ liệu tiếng Việt.

Tài liệu tham khảo:

- [PhoBERT-base-v2 trên Hugging Face](https://huggingface.co/vinai/phobert-base-v2)
- [GitHub của PhoBERT](https://github.com/VinAIResearch/PhoBERT)
- [Bài báo khoa học về PhoBERT](https://aclanthology.org/2020.findings-emnlp.92/)
- [Thông số cấu hình PhoBERT-base-v2](https://huggingface.co/vinai/phobert-base-v2/blob/main/config.json)

---

## 2. Kiến trúc của PhoBERT-base-v2

PhoBERT sử dụng kiến trúc Transformer Encoder, tức là có khả năng biểu diễn mỗi token dựa trên ngữ cảnh của cả câu, không chỉ dựa vào bản thân token đó.

### Thông số kiến trúc

| Thông số | Tên trong config.json | Giá trị |
|---|---|---:|
| Số tầng Transformer | num_hidden_layers | 12 |
| Kích thước vector biểu diễn mỗi token | hidden_size | 768 |
| Số Attention Head trong mỗi tầng | num_attention_heads | 12 |
| Kích thước trung gian của Feed Forward | intermediate_size | 3072 |
| Kích thước bộ từ vựng | vocab_size | 64001 |
| Số token đầu vào tối đa | | 256 |
| Kích thước bảng embedding vị trí | max_position_embeddings | 258 |
| Xác suất Dropout | hidden_dropout_prob | 0.1 |
| Hàm kích hoạt | hidden_act | GELU |

GELU là hàm kích hoạt phi tuyến có hình dạng gần giống ReLU nhưng có sự chuyển tiếp mượt hơn.

Công thức của ReLU:

$$
ReLU(x) = \max(x, 0)
$$

Công thức của GELU:

$$
GELU(x) = x\Phi(x)
$$

Trong đó, $\Phi(x)$ là hàm phân phối tích lũy của phân phối chuẩn tắc.

### Vai trò của PhoBERT trong dự án

Trong dự án này, PhoBERT được sử dụng để tạo ra vector biểu diễn ngữ cảnh cho mỗi token trong câu đầu vào.

Mỗi token sau khi đi qua 12 tầng Transformer Encoder sẽ được biểu diễn bằng một vector gồm 768 giá trị.

Giả sử câu đầu vào có L token thì đầu ra của PhoBERT Encoder có kích thước:

```text
[L, 768]
```

Nếu xử lý đồng thời B câu đã được padding về cùng độ dài L thì đầu ra có kích thước:

```text
[B, L, 768]
```

Từ các vector này, ta tiếp tục cho chúng đi qua các lớp phân loại do dự án tự xây dựng để phục vụ 3 nhiệm vụ:

- Phân loại Intent.
- Nhận diện Device TAG.
- Nhận diện Schedule Entity.

Như vậy, dự án tận dụng khả năng biểu diễn ngữ cảnh tiếng Việt mà PhoBERT đã học được trong quá trình pre-train, thay vì phải huấn luyện một mô hình ngôn ngữ từ đầu.

---

## 3. Quy trình sử dụng PhoBERT

Để sử dụng PhoBERT, dự án cần tải 3 thành phần riêng biệt:

| Thành phần | Chức năng |
|---|---|
| VnCoreNLP | Chuẩn hóa và phân đoạn từ tiếng Việt |
| PhoBERT Tokenizer | Chia từ thành subword và chuyển thành ID |
| PhoBERT Encoder | Chuyển các ID thành vector biểu diễn ngữ cảnh |

Sau đó, sử dụng thư viện PyTorch để xây dựng một mô hình sử dụng chung PhoBERT Encoder và bổ sung 3 Classification Head.

### 3.1. VnCoreNLP

Trong tiếng Việt, một từ có thể được cấu tạo từ nhiều âm tiết.

Trong quá trình pre-train PhoBERT, nhóm tác giả đã sử dụng bộ phân đoạn từ RDRSegmenter thuộc VnCoreNLP. Vì vậy, dữ liệu đầu vào của dự án cũng cần được xử lý tương tự.

Dự án chỉ sử dụng chức năng phân đoạn từ (Word Segmentation), không sử dụng các chức năng khác như POS Tagging, NER hay Dependency Parsing của VnCoreNLP.

Chương trình `download_vncorenlp.py` được sử dụng để tải các file cần thiết:

```text
D:/vncorenlp/
├── VnCoreNLP-1.2.jar
└── models/
    └── wordsegmenter/
        ├── vi-vocab
        └── wordsegmenter.rdr
```

Để triển khai mô hình, cần cài đặt thêm 3 thư viện:

```bash
pip install torch transformers py_vncorenlp
```

Đồng thời cần cài Java để chạy VnCoreNLP.

Ví dụ, sau khi đưa câu qua VnCoreNLP:

```text
x1 = bật đèn phòng khách
              ↓
x2 = bật đèn phòng_khách
```

Hai âm tiết "phòng" và "khách" được ghép lại bằng dấu "_" để biểu diễn thành một từ.

Tài liệu tham khảo: [GitHub của VnCoreNLP](https://github.com/vncorenlp/VnCoreNLP).

### 3.2. PhoBERT Tokenizer

Tokenizer đã được xây dựng sẵn trong quá trình pre-train. Do đó, dự án tận dụng trực tiếp Tokenizer này mà không cần tự xây dựng bộ từ vựng hay huấn luyện lại thuật toán BPE.

Tokenizer tiếp tục chia các từ thành subword (x2 → x3), sau đó chuyển chúng thành các ID tương ứng trong Vocabulary (x3 → x4).

**Ví dụ:**

Giả sử câu đầu vào sau khi phân đoạn từ bằng VnCoreNLP là:

```text
x2 = bật đèn phòng_khách
```

PhoBERT Tokenizer tiếp tục chia các word thành subword bằng thuật toán BPE.

- Nếu word đã có trong Vocabulary thì có thể giữ nguyên.
- Nếu word chưa có trong Vocabulary thì có thể chia thành nhiều subword nhỏ hơn.

Giả sử kết quả tokenization như sau:

```text
x3 = ["bật", "đèn", "phòng_@@", "khách"]
```

Trong đó, ký hiệu `@@` cho biết subword hiện tại chưa kết thúc word.

Tiếp theo, Tokenizer tra cứu ID của từng token trong Vocabulary.

Ví dụ bảng ánh xạ:

| Token | Token ID |
|---|---:|
| bật | 1250 |
| đèn | 2310 |
| phòng_@@ | 4560 |
| khách | 820 |

Kết quả:

```text
x4 = [1250, 2310, 4560, 820]
```

Ngoài ra, Tokenizer còn thêm hai token đặc biệt:

- `<s>`: Đánh dấu bắt đầu câu, có ID = 0.
- `</s>`: Đánh dấu kết thúc câu, có ID = 2.

Kết quả cuối cùng:

```text
Tokens    = ["<s>", "bật", "đèn", "phòng_@@", "khách", "</s>"]

input_ids = [0, 1250, 2310, 4560, 820, 2]
```

Như vậy, từ một câu tiếng Việt ban đầu, ta đã thu được một dãy số nguyên có thể đưa vào PhoBERT Encoder.

Lưu ý: Cách chia subword và các Token ID trong ví dụ trên chỉ mang tính minh họa.

Dự án tự xây dựng thêm chương trình `phobert_tokenizer.py` ở PhoBERTSmartHome/preprocessing để lưu thông tin ánh xạ giữa subword, word và character offset, phục vụ quá trình gán nhãn và khôi phục Entity sau dự đoán.

Tải PhoBERT Tokenizer bằng:

```python
from transformers import AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained("vinai/phobert-base-v2", use_fast=False)
```

Các file phục vụ Tokenizer đã được cung cấp sẵn trên Hugging Face, trong đó:

- `vocab.txt`: Bộ từ vựng của PhoBERT.
- `bpe.codes`: Các quy tắc ghép ký tự của thuật toán BPE.

### 3.3. PhoBERT Encoder

Tải PhoBERT Encoder bằng:

```python
from transformers import AutoModel

encoder = AutoModel.from_pretrained("vinai/phobert-base-v2", add_pooling_layer=False)
```

Lệnh trên tự động tải cấu hình và trọng số pretrained từ Hugging Face nếu chưa có trong bộ nhớ cache.

Mô hình PhoBERT gốc được pre-train bằng nhiệm vụ dự đoán những token bị che đi trong câu (MLM - Masked Language Modeling).

Tuy nhiên, dự án không sử dụng chức năng dự đoán token bị che mà chỉ cần khả năng biểu diễn ngữ cảnh của PhoBERT.

Do đó:

- Sử dụng `AutoModel` thay vì `AutoModelForMaskedLM` để lấy phần Encoder mà không sử dụng MLM Head.
- Đặt `add_pooling_layer=False` vì dự án sẽ tự lấy vector của token đầu tiên để phân loại Intent.

Đầu vào của Encoder:

- `input_ids`: Danh sách ID của các token.
- `attention_mask`: Xác định các token thực và token được thêm vào để padding.

Đầu ra được sử dụng trong dự án là `last_hidden_state`, chứa vector biểu diễn ngữ cảnh của tất cả các token.

```text
Input IDs:         [B, L]
Attention Mask:    [B, L]
                       ↓
              PhoBERT Encoder
                       ↓
Last Hidden State: [B, L, 768]
```

Trong đó:

- B: Số lượng câu trong một batch.
- L: Số lượng token của mỗi câu sau padding.
- 768: Kích thước vector biểu diễn mỗi token.

---

## 4. Xây dựng mô hình SmartHomePhoBERT

Sau khi tải PhoBERT Encoder, dự án tự xây dựng lớp `SmartHomePhoBERT` trong:

```text
model/PhoBERTSmartHome/nlp/model.py
```

Ý tưởng là sử dụng chung một PhoBERT Encoder và bổ sung 3 Classification Head hoạt động song song.

```text
                Input IDs + Attention Mask
                            │
                            ▼
                  PhoBERT-base-v2 Encoder
                            │
                            ▼
                  Hidden States [B, L, 768]
                            │
           ┌────────────────┼────────────────┐
           │                │                │
           ▼                ▼                ▼
       Token <s>        Mọi token        Mọi token
       [B, 768]       [B, L, 768]      [B, L, 768]
           │                │                │
           ▼                ▼                ▼
        Dropout          Dropout          Dropout
           │                │                │
           ▼                ▼                ▼
      Intent Head        TAG Head       Schedule Head
        768 → 6           768 → 3          768 → 9
           │                │                │
           ▼                ▼                ▼
        [B, 6]          [B, L, 3]        [B, L, 9]
```

Đây là kiến trúc đa nhiệm sử dụng chung Encoder (Shared Encoder Multi-task Learning).

### 4.1. Intent Head

Intent Head có nhiệm vụ phân loại ý định của cả câu thành 1 trong 6 nhãn:

- TURN_ON
- TURN_OFF
- CANCEL_SCHEDULE
- QUERY_STATUS
- NO_ACTION
- UNKNOWN

Ý tưởng là PhoBERT Encoder trả về vector của tất cả các token, trong đó token đầu tiên là token đặc biệt `<s>`.

Dự án sử dụng vector biểu diễn ngữ cảnh của token `<s>` làm vector đại diện cho cả câu để phân loại Intent.

```python
cls_vector = hidden_states[:, 0, :]
intent_logits = self.intent_head(self.dropout(cls_vector))
```

Cấu trúc Head:

```python
self.intent_head = nn.Linear(768, 6)
```

Đầu vào gồm 768 giá trị, đầu ra gồm 6 điểm dự đoán (logits) tương ứng với 6 Intent.

```text
Hidden States: [B, L, 768]
            ↓
Lấy vector của token <s>
            ↓
         [B, 768]
            ↓
      Linear(768, 6)
            ↓
          [B, 6]
```

### 4.2. Device TAG Head

Nhiệm vụ của TAG Head là gán nhãn cho từng token để trích xuất các thông tin liên quan đến thiết bị.

Dự án không phân biệt riêng DEVICE_TYPE, LOCATION hay FLOOR mà sử dụng chung 3 nhãn BIO:

| Nhãn | Ý nghĩa |
|---|---|
| O | Không thuộc TAG |
| B-TAG | Bắt đầu một TAG |
| I-TAG | Tiếp tục TAG đang xét |

Cấu trúc Head:

```python
self.tag_head = nn.Linear(768, 3)
```

Khác với Intent Head, TAG Head nhận vector của tất cả các token:

```python
tag_logits = self.tag_head(self.dropout(hidden_states))
```

Mỗi token có vector đầu vào gồm 768 giá trị và đầu ra gồm 3 điểm dự đoán tương ứng với 3 nhãn BIO.

```text
Hidden States: [B, L, 768]
            ↓
      Linear(768, 3)
            ↓
        [B, L, 3]
```

Sau đó, dự án sử dụng thông tin ánh xạ `word_ids` và các nhãn BIO để ghép lại những TAG hoàn chỉnh.

### 4.3. Schedule Head

Schedule Head có cách hoạt động tương tự TAG Head, nhưng thực hiện nhận diện thông tin thời gian.

Có tổng cộng 9 nhãn:

| Loại Entity | Nhãn BIO |
|---|---|
| Không thuộc Schedule Entity | O |
| DURATION | B-DURATION, I-DURATION |
| SCHEDULED_DELAY | B-SCHEDULED_DELAY, I-SCHEDULED_DELAY |
| SCHEDULED_START_AT | B-SCHEDULED_START_AT, I-SCHEDULED_START_AT |
| SCHEDULED_END_AT | B-SCHEDULED_END_AT, I-SCHEDULED_END_AT |

Cấu trúc Head:

```python
self.time_head = nn.Linear(768, 9)
```

Quá trình dự đoán:

```python
time_logits = self.time_head(self.dropout(hidden_states))
```

Mỗi token có vector đầu vào gồm 768 giá trị và đầu ra gồm 9 điểm dự đoán tương ứng với 9 nhãn BIO.

```text
Hidden States: [B, L, 768]
            ↓
      Linear(768, 9)
            ↓
        [B, L, 9]
```

---

## 5. Bản chất của các Classification Head

### 5.1. Cấu trúc Linear Head

Cả 3 Head đều chỉ là những tầng Linear đơn giản, thực hiện phép biến đổi:

$$
y = Wx + b
$$

Trong đó:

- x: Vector đầu vào gồm 768 giá trị do PhoBERT tạo ra.
- W: Ma trận trọng số.
- b: Vector bias.
- y: Vector chứa các điểm dự đoán (logits).

Ma trận trọng số W và vector bias b là những tham số cần được học trong quá trình huấn luyện.

Công thức tính số tham số của một tầng Linear:

$$
N_{params} = N_{input} \times N_{output} + N_{output}
$$

Số tham số của 3 Classification Head:

| Head | Input | Output | Weight | Bias | Tổng tham số |
|---|---:|---:|---:|---:|---:|
| Intent Head | 768 | 6 | 4608 | 6 | 4614 |
| TAG Head | 768 | 3 | 2304 | 3 | 2307 |
| Schedule Head | 768 | 9 | 6912 | 9 | 6921 |
| **Tổng** | | | **13824** | **18** | **13842** |

Như vậy, dự án chỉ bổ sung thêm 13.842 tham số cho 3 Classification Head trên nền PhoBERT có khoảng 135 triệu tham số.

### 5.2. Dropout

Trước mỗi Classification Head đều sử dụng Dropout:

```python
self.dropout = nn.Dropout(0.1)
```

Dropout giúp giảm Overfitting bằng cách ngẫu nhiên đặt một phần các giá trị kích hoạt về 0 trong quá trình huấn luyện.

Với xác suất Dropout bằng 0.1, mỗi giá trị kích hoạt có xác suất 10% bị đặt về 0.

Các giá trị còn lại được điều chỉnh tỷ lệ để giữ nguyên kỳ vọng của đầu ra.

Dropout không chứa tham số cần huấn luyện và không được áp dụng khi mô hình ở chế độ `eval()`.

### 5.3. Đóng băng PhoBERT Encoder

Chương trình `model.py` hỗ trợ cơ chế đóng băng Encoder thông qua tham số `freeze_encoder`.

Khi bật chế độ đóng băng:

```python
self.encoder.requires_grad_(False)
```

Toàn bộ trọng số pretrained của PhoBERT được giữ nguyên, chỉ huấn luyện 13.842 tham số mới của 3 Classification Head.

```text
PhoBERT Encoder     : Giữ nguyên trọng số
Intent Head        : Huấn luyện 4614 tham số
TAG Head           : Huấn luyện 2307 tham số
Schedule Head      : Huấn luyện 6921 tham số
```

Việc đóng băng Encoder giúp:

- Tận dụng kiến thức tiếng Việt mà PhoBERT đã học được.
- Giảm số lượng tham số cần huấn luyện.
- Giảm lượng bộ nhớ và tài nguyên tính toán.
- Hạn chế nguy cơ Overfitting khi Dataset có kích thước nhỏ.

Ngoài ra, khi Encoder bị đóng băng, chương trình giữ Encoder ở chế độ `eval()` để vô hiệu hóa Dropout bên trong Encoder.

Cần phân biệt hai phương pháp:

| Phương pháp | PhoBERT Encoder | Classification Head |
|---|---|---|
| Feature Extraction | Giữ nguyên trọng số | Huấn luyện |
| Full Fine-tuning | Cập nhật trọng số | Huấn luyện |

Nếu đặt `freeze_encoder=False` thì Encoder cũng có thể được cập nhật trọng số trong quá trình huấn luyện.

---

## 6. Ví dụ hoạt động của toàn bộ mô hình

Giả sử câu đầu vào là:

```text
x1 = bật đèn phòng khách sau 10 phút
```

Sau khi phân đoạn từ bằng VnCoreNLP:

```text
x2 = bật đèn phòng_khách sau 10 phút
```

Tiếp theo, đưa x2 qua PhoBERT Tokenizer để chia thành các subword, chuyển thành Token ID rồi đưa qua PhoBERT Encoder.

PhoBERT Encoder tạo ra vector biểu diễn ngữ cảnh gồm 768 giá trị cho mỗi token.

Các vector này tiếp tục được đưa qua 3 Classification Head để thực hiện dự đoán.

### Kết quả mong muốn của Intent Head

```text
TURN_ON
```

### Kết quả mong muốn của TAG Head và Schedule Head

Minh họa kết quả dự đoán ở cấp word:

| Word | TAG Head | Schedule Head |
|---|---|---|
| bật | O | O |
| đèn | B-TAG | O |
| phòng_khách | B-TAG | O |
| sau | O | O |
| 10 | O | B-SCHEDULED_DELAY |
| phút | O | I-SCHEDULED_DELAY |

Trong thực tế, các Head dự đoán ở cấp token/subword. Dự án sử dụng thông tin ánh xạ giữa subword và word để lấy lại nhãn tương ứng với từng word.

### Kết quả sau khi giải mã và ghép Entity

```json
{
    "intent": "TURN_ON",
    "device_entities": [
        {
            "type": "TAG",
            "text": "đèn"
        },
        {
            "type": "TAG",
            "text": "phòng khách"
        }
    ],
    "schedule_entities": [
        {
            "type": "SCHEDULED_DELAY",
            "text": "10 phút"
        }
    ]
}
```

Như vậy, chỉ cần đưa câu qua PhoBERT Encoder một lần là có thể thực hiện đồng thời cả 3 nhiệm vụ:

- Sentence Classification: Phân loại Intent của cả câu.
- Token Classification: Nhận diện Device TAG.
- Token Classification: Nhận diện Schedule Entity.

Việc sử dụng chung một Encoder giúp tránh phải xây dựng 3 mô hình PhoBERT riêng biệt cho 3 nhiệm vụ.

# II. CẤU TRÚC THƯ MỤC DỰ ÁN

## 1. Cấu trúc thư mục

```text
PhoBERTSmartHome/
├── docs.txt
├── PhoBERTSmartHome_guide.md
│
├── nlp/
│   ├── __init__.py
│   └── model.py
│
├── preprocessing/
│   ├── __init__.py
│   ├── word_segment.py
│   ├── phobert_tokenizer.py
│   ├── label_alignment.py
│   └── data/
│       ├── __init__.py
│       ├── dataset.py
│       └── dataloader.py
│
├── scripts/
│   └── test_dataset_pipeline.py
│
└── vn_corenlp/
    └── download_vncorenlp.py
```

## 2. Chức năng của từng chương trình

### 2.1. vn_corenlp/

Chứa chương trình tải các tài nguyên cần thiết của VnCoreNLP.

| Chương trình | Chức năng |
|---|---|
| download_vncorenlp.py | Tải file JAR, bộ từ vựng và mô hình phân đoạn từ của VnCoreNLP. |

### 2.2. preprocessing/

Chứa các chương trình tiền xử lý dữ liệu trước khi đưa vào mô hình PhoBERT.

| Chương trình | Chức năng |
|---|---|
| word_segment.py | Chuẩn hóa và phân đoạn câu tiếng Việt thành các word bằng VnCoreNLP, đồng thời xác định character offset của từng word. |
| phobert_tokenizer.py | Chia word thành subword, chuyển thành Token ID và xây dựng thông tin ánh xạ giữa subword, word và character offset. |
| label_alignment.py | Chuyển các Entity được gán nhãn theo character offset thành nhãn BIO tương ứng với word, sau đó ánh xạ nhãn xuống cấp token/subword. |

### 2.3. preprocessing/data/

Sau khi có các chương trình tiền xử lý, cần xây dựng thêm Dataset và DataLoader để có thể đưa dữ liệu vào mô hình trong quá trình huấn luyện.

| Chương trình | Chức năng |
|---|---|
| dataset.py | Đọc dữ liệu JSONL, đưa từng mẫu qua các bước tiền xử lý và chuyển dữ liệu thành Tensor. |
| dataloader.py | Gom các mẫu thành batch, thực hiện padding để các mẫu trong cùng một batch có kích thước phù hợp khi đưa vào mô hình. |

### 2.4. nlp/

Chứa chương trình xây dựng kiến trúc mô hình NLP của hệ thống.

| Chương trình | Chức năng |
|---|---|
| model.py | Tải PhoBERT Encoder đã được pre-train, bổ sung Intent Head, Device TAG Head và Schedule Head để thực hiện đồng thời 3 nhiệm vụ. |

### 2.5. scripts/

Chứa các chương trình kiểm thử.

| Chương trình | Chức năng |
|---|---|
| test_dataset_pipeline.py | Kiểm tra toàn bộ quy trình tiền xử lý Dataset, từ phân đoạn từ, tokenization, ánh xạ nhãn cho đến tạo Tensor và batch. Đồng thời ghi lại các mẫu gặp lỗi để phục vụ quá trình sàng lọc Dataset. |

### 2.6. Các file khác

| File | Chức năng |
|---|---|
| docs.txt | Ghi chú trong quá trình phát triển. |
| PhoBERTSmartHome_guide.md | Tài liệu mô tả kiến trúc mô hình, thuật toán và các công đoạn xử lý của dự án. |
| __init__.py | Khai báo các thư mục dưới dạng Python Package để phục vụ việc import giữa các chương trình. |

## 3. Mối liên hệ giữa các chương trình

Toàn bộ quá trình xử lý dữ liệu phục vụ huấn luyện mô hình có thể được hình dung như sau:

```text
Dataset (JSONL)
        │
        ▼
word_segment.py
        │
        ▼
phobert_tokenizer.py
        │
        ▼
label_alignment.py
        │
        ▼
dataset.py
        │
        ▼
dataloader.py
        │
        ▼
model.py
        │
        ├── Intent Head
        ├── Device TAG Head
        └── Schedule Head
```

Trong đó, dataset.py sử dụng 3 chương trình word_segment.py,
phobert_tokenizer.py và label_alignment.py để xử lý từng mẫu dữ liệu.

DataLoader tiếp tục lấy các mẫu đã được xử lý từ Dataset,
gom thành batch và thực hiện padding trước khi đưa vào mô hình.

Chương trình test_dataset_pipeline.py được sử dụng để kiểm tra
toàn bộ quy trình tiền xử lý và tạo batch trước khi tiến hành
huấn luyện thực tế.

Các phần tiếp theo sẽ trình bày chi tiết ý tưởng, thuật toán,
cấu trúc dữ liệu đầu vào, đầu ra và cách triển khai của từng
chương trình trong quy trình trên.

# III. CÁC CÔNG ĐOẠN XỬ LÝ

## 1. Phân đoạn từ - word_segment.py

Bên cạnh việc chuyển câu đầu vào:

```text
x1 = Bật đèn phòng khách sau 10 phút
                 ↓ VnCoreNLP
x2 = Bật đèn phòng_khách sau 10 phút
```

Quy trình xử lý còn yêu cầu lưu kèm character offset để xác định vị trí của từng word, từ đó có thể xác định lại các Entity đã được gán nhãn.

Ví dụ, với câu: `Bật đèn phòng khách sau 10 phút`

Các Entity trong Dataset được gán nhãn theo character offset:

| Entity | Start | End | Type |
|---|---:|---:|---|
| đèn | 4 | 7 | TAG |
| phòng khách | 8 | 19 | TAG |
| 10 phút | 24 | 31 | SCHEDULED_DELAY |

Sau khi phân đoạn từ bằng VnCoreNLP và tính character offset của từng word, ta thu được:

| Word | Start | End |
|---|---:|---:|
| Bật | 0 | 3 |
| đèn | 4 | 7 |
| phòng_khách | 8 | 19 |
| sau | 20 | 23 |
| 10 | 24 | 26 |
| phút | 27 | 31 |

Lúc này, chỉ cần so sánh offset của từng word sau khi phân đoạn với offset của các Entity đã được gán nhãn là ta có thể xác định word nào thuộc Entity nào.

Ví dụ, Entity `10 phút` có offset [24, 31):

- Word `10` có offset [24, 26), nằm ở đầu Entity nên được gán nhãn B-SCHEDULED_DELAY.
- Word `phút` có offset [27, 31), nằm ở phần tiếp theo của Entity nên được gán nhãn I-SCHEDULED_DELAY.

**Kết quả:**

| Word | TAG Label | Schedule Label |
|---|---|---|
| Bật | O | O |
| đèn | B-TAG | O |
| phòng_khách | B-TAG | O |
| sau | O | O |
| 10 | O | B-SCHEDULED_DELAY |
| phút | O | I-SCHEDULED_DELAY |

Như vậy, việc lưu character offset giúp liên kết các word sau khi phân đoạn với các Entity đã được gán nhãn trong Dataset.

Bản thân PhoBERT không yêu cầu character offset. Đây là thông tin bổ sung do dự án tự xây dựng để phục vụ quá trình gán nhãn BIO khi huấn luyện và khôi phục Entity khi dự đoán.

### Xây dựng chương trình word_segment.py

File `word_segment.py` có nhiệm vụ xây dựng lớp `WordSegmenter` để quản lý mô hình VnCoreNLP, thực hiện phân đoạn từ và lưu trữ kết quả xử lý dưới dạng các cấu trúc dữ liệu.

**Đầu vào:** Một chuỗi văn bản tiếng Việt (`str`).

**Đầu ra:** Một đối tượng `SegmentedText` chứa 3 thông tin:

- `original`: Câu sau khi được chuẩn hóa, không chứa dấu "_" nối các âm tiết.
- `segmented`: Câu sau khi phân đoạn từ bằng VnCoreNLP.
- `words`: Danh sách các word cùng character offset tương ứng.

Ví dụ kết quả đầu ra:

```python
SegmentedText(
    original="Bật đèn phòng khách sau 10 phút",     <== x1
    segmented="Bật đèn phòng_khách sau 10 phút",    <== x2
    words=[
        SegmentedWord("Bật", 0, 3),
        SegmentedWord("đèn", 4, 7),
        SegmentedWord("phòng_khách", 8, 19),
        SegmentedWord("sau", 20, 23),
        SegmentedWord("10", 24, 26),
        SegmentedWord("phút", 27, 31)
    ]
)
```

Chương trình sử dụng `@dataclass` để định nghĩa 2 cấu trúc dữ liệu là `SegmentedWord` và `SegmentedText`, giúp thuận tiện hơn trong việc khởi tạo và lưu trữ kết quả.

### Các hàm chính

| Hàm | Chức năng |
|---|---|
| `__init__()` | Kiểm tra đường dẫn và khởi tạo mô hình VnCoreNLP từ các file đã tải về ổ đĩa. |
| `segment(text)` | Chuẩn hóa Unicode, phân đoạn từ, tính character offset và trả về đối tượng SegmentedText. |

Mô hình VnCoreNLP chỉ cần được khởi tạo một lần, sau đó có thể sử dụng nhiều lần hàm `segment()` để xử lý các câu khác nhau.

### Các thư viện được sử dụng

| Thư viện | Chức năng |
|---|---|
| `unicodedata` | Chuẩn hóa ký tự Unicode về dạng NFC để thống nhất cách biểu diễn và tính độ dài chuỗi tiếng Việt. |
| `py_vncorenlp` | Khởi tạo và sử dụng mô hình VnCoreNLP với chức năng phân đoạn từ (`annotators=["wseg"]`). |
| `dataclasses` | Định nghĩa các cấu trúc dữ liệu lưu trữ kết quả. |
| `pathlib` | Quản lý và kiểm tra đường dẫn chứa mô hình. |



**Lưu ý:** Character offset được tính trên câu đã được xây dựng lại, không phải trên câu đầu vào ban đầu. Đây cũng là lý do dự án cần thực hiện bước chuẩn hóa Dataset bằng `5_normalize_dataset.py` trước khi huấn luyện.

Cách sử dụng cụ thể character offset sẽ được trình bày chi tiết ở các phần tiếp theo.


## 2. Token hóa - phobert_tokenizer.py

Công việc tiếp theo, dù là Training hay Inference, sau khi có được x2 thì ta sẽ tiến hành token hóa bằng cách sử dụng bộ Tokenizer có sẵn của PhoBERT.

Tokenizer thực hiện tách các word thành subword bằng thuật toán BPE, sau đó ánh xạ mỗi subword thành một ID tương ứng trong Vocabulary.

Ví dụ minh họa:

```text
x2 = Bật đèn phòng_khách
            ↓ Tokenization
x3 = ["Bật", "đèn", "phòng_@@", "khá", "ch"] <== ví dụ thôi
            ↓ Vocabulary
x4 = [1250, 2310, 4560, 820, 1241]
```

Đồng thời, chương trình sử dụng Tokenizer để chèn thêm 2 token đặc biệt:

- `<s>`: Đại diện cho vị trí bắt đầu câu, vector của token này sau khi đi qua PhoBERT được sử dụng để phân loại Intent.
- `</s>`: Đánh dấu vị trí kết thúc câu.

Ngoài ra, chương trình còn xây dựng:

- `attention_mask`: Xác định token hợp lệ (1) và token padding (0). Ở công đoạn này chưa thực hiện padding nên tất cả giá trị đều bằng 1.
- `word_ids`: Lưu thông tin ánh xạ giữa mỗi subword và word đã sinh ra nó.

Ví dụ:

| Token | Input ID | Attention Mask | Word ID |
|---|---:|---:|---:|
| `<s>` | 0 | 1 | None |
| Bật | 1250 | 1 | 0 |
| đèn | 2310 | 1 | 1 |
| phòng_@@ | 4560 | 1 | 2 |
| khách | 820 | 1 | 2 |
| `</s>` | 2 | 1 | None |

Như vậy, thông qua word_ids, ta biết được hai subword "phòng_@@" và "khách" đều thuộc word "phòng_khách".

Độ dài tối đa mà chương trình đang sử dụng là 256 token, bao gồm cả 2 token đặc biệt. Nếu vượt quá giới hạn này thì chương trình báo lỗi, không tự động cắt bớt token để tránh làm mất Entity.

### Xây dựng chương trình phobert_tokenizer.py

File `phobert_tokenizer.py` có nhiệm vụ xây dựng lớp `PhoBERTTokenizer` để quản lý Tokenizer và chuyển kết quả phân đoạn từ thành dữ liệu đầu vào cho PhoBERT.

**Đầu vào:** Đối tượng `SegmentedText` được trả về từ `word_segment.py`.

**Đầu ra:** Đối tượng `TokenizedText` chứa các thuộc tính:

| Thuộc tính | Chức năng | Ví dụ |
|---|---|---|
| `original` | Câu đã được chuẩn hóa (x1) | `"Bật đèn phòng khách"` |
| `segmented` | Câu đã được phân đoạn từ (x2) | `"Bật đèn phòng_khách"` |
| `words` | Danh sách word và character offset trên x1 | `[SegmentedWord("Bật", 0, 3), SegmentedWord("đèn", 4, 7), SegmentedWord("phòng_khách", 8, 19)]` |
| `tokens` | Danh sách token sau BPE, bao gồm special token | `["<s>", "Bật", "đèn", "phòng_@@", "khách", "</s>"]` |
| `input_ids` | ID của từng token trong Vocabulary | `[0, 1250, 2310, 4560, 820, 2]` |
| `attention_mask` | Xác định token hợp lệ (1) và token padding (0) | `[1, 1, 1, 1, 1, 1]` |
| `word_ids` | Xác định mỗi token thuộc word nào | `[None, 0, 1, 2, 2, None]` |

Ba thuộc tính `original`, `segmented` và `words` được giữ nguyên từ đầu vào.

### Các hàm và thư viện được sử dụng

Chương trình chủ yếu sử dụng `AutoTokenizer` thuộc thư viện `transformers`.

| Hàm | Chức năng |
|---|---|
| from_pretrained() | Tải Tokenizer đã được xây dựng sẵn của PhoBERT |
| tokenize() | Chia word thành các subword bằng BPE |
| convert_tokens_to_ids() | Chuyển token thành ID trong Vocabulary |
| build_inputs_with_special_tokens() | Chèn thêm ID của `<s>` và `</s>` |
| convert_ids_to_tokens() | Chuyển ID ngược lại thành token |

### Xây dựng ánh xạ word_ids

Ví dụ, sau khi thực hiện word_segment.py, ta có danh sách word:

```python
words = ["Bật", "đèn", "phòng_khách"]
```

Thay vì đưa cả câu qua Tokenizer cùng một lúc, chương trình đưa lần lượt từng word qua Tokenizer để biết mỗi word sinh ra bao nhiêu subword.

Ban đầu khởi tạo 2 danh sách rỗng:

```python
subwords = []
subword_word_ids = []
```

Giả sử kết quả token hóa từng word như sau:

| Word Index | Word | Kết quả Tokenization | Số subword |
|---:|---|---|---:|
| 0 | Bật | `["Bật"]` | 1 |
| 1 | đèn | `["đèn"]` | 1 |
| 2 | phòng_khách | `["phòng_@@", "khá@@", "ch"]` | 3 |

Mỗi lần token hóa một word, chương trình thêm các subword thu được vào danh sách `subwords`, đồng thời thêm index của word đó vào `subword_word_ids` tương ứng với số lượng subword được sinh ra.

Quá trình thực hiện:

| Lần lặp | subwords | subword_word_ids |
|---:|---|---|
| 1 | `["Bật"]` | `[0]` |
| 2 | `["Bật", "đèn"]` | `[0, 1]` |
| 3 | `["Bật", "đèn", "phòng_@@", "khá@@", "ch"]` | `[0, 1, 2, 2, 2]` |

Cuối cùng, sau khi bổ sung 2 special token `<s>` và `</s>`, chương trình thêm giá trị `None` vào đầu và cuối danh sách word_ids vì 2 token này không thuộc bất kỳ word nào.

Kết quả:

| Token | Word ID | Word cha |
|---|---:|---|
| `<s>` | None | - |
| Bật | 0 | Bật |
| đèn | 1 | đèn |
| phòng_@@ | 2 | phòng_khách |
| khá@@ | 2 | phòng_khách |
| ch | 2 | phòng_khách |
| `</s>` | None | - |

```python
word_ids = [None, 0, 1, 2, 2, 2, None]
```

Như vậy, dù một word bị chia thành bao nhiêu subword thì thông qua word_ids, ta vẫn có thể truy ngược lại word ban đầu.
```
Lưu ý: Cách chia subword trong ví dụ trên chỉ mang tính minh họa.
```

Chương trình cũng kiểm tra kết quả token hóa từng word có giống kết quả token hóa trực tiếp toàn bộ câu hay không.

Việc sử dụng cụ thể word_ids sẽ được trình bày ở công đoạn ánh xạ nhãn BIO tiếp theo.

## 3. Ánh xạ nhãn - label_alignment.py

Trong Dataset, ta chỉ lưu trực tiếp các Entity cùng với các thông tin Text, Type, Start và End, chưa thực hiện gán nhãn B, I, O.

Tuy nhiên, để huấn luyện mô hình, ta cần chuyển các Entity này thành nhãn BIO tương ứng với từng token/subword.

Do đó, chương trình `label_alignment.py` được xây dựng để thực hiện hai nhiệm vụ:

- Sử dụng character offset để chuyển các Entity thành nhãn BIO tương ứng với từng word.
- Sử dụng word_ids để ánh xạ các nhãn BIO từ word xuống subword, đồng thời chuyển chúng thành Label ID.

Chương trình chỉ sử dụng kết quả của hai công đoạn trước, không trực tiếp thực hiện lại việc phân đoạn từ hay token hóa.

**Đầu vào:**

- `sample`: Mẫu dữ liệu chứa các Entity đã được gán nhãn.
- `tokenized`: Đối tượng TokenizedText thu được từ phobert_tokenizer.py.
- `label_maps`: Bảng ánh xạ giữa nhãn BIO và Label ID.

**Đầu ra:**

- `tag_labels`: Danh sách Label ID phục vụ huấn luyện Device TAG Head.
- `time_labels`: Danh sách Label ID phục vụ huấn luyện Schedule Head.

Cả hai danh sách đều có độ dài bằng `input_ids`.

### Đầu vào và đầu ra của label_alignment.py

Hàm xử lý chính của chương trình:

```python
align_labels(sample, tokenized, label_maps)
```

**Đầu vào gồm 3 thành phần:**

| Tham số | Nội dung | Nguồn |
|---|---|---|
| `sample` | Mẫu dữ liệu chứa text và các Entity đã được gán nhãn | Dataset (JSONL) |
| `tokenized` | Đối tượng TokenizedText chứa kết quả tiền xử lý | phobert_tokenizer.py |
| `label_maps` | Bảng ánh xạ giữa nhãn BIO và Label ID | label_maps.json |

Trong đó, chương trình chỉ sử dụng 3 thuộc tính của TokenizedText:

- `original`: Kiểm tra nội dung câu và offset của Entity.
- `words`: Sử dụng character offset để gán nhãn BIO cho từng word.
- `word_ids`: Ánh xạ nhãn BIO từ word xuống subword.

**Đầu ra:** Một Dictionary chứa 2 danh sách Label ID.

| Thuộc tính | Chức năng |
|---|---|
| `tag_labels` | Nhãn thực tế tương ứng với từng token, phục vụ tính Loss cho Device TAG Head |
| `time_labels` | Nhãn thực tế tương ứng với từng token, phục vụ tính Loss cho Schedule Head |

Ví dụ:

```python
{
    "tag_labels": [-100, 0, 1, 1, -100, -100, 0, 0, 0, -100],
    "time_labels": [-100, 0, 0, 0, -100, -100, 0, 3, 4, -100]
}
```

Trong ví dụ trên, giả sử B-SCHEDULED_DELAY có ID = 3 và I-SCHEDULED_DELAY có ID = 4.

Cả hai danh sách đều có độ dài bằng `input_ids`, đảm bảo mỗi token đầu vào đều có một Label ID tương ứng để phục vụ quá trình tính Loss.

Chương trình không trực tiếp sử dụng VnCoreNLP hay PhoBERT Tokenizer mà chỉ xử lý kết quả đã thu được từ hai công đoạn trước. Đồng thời, chương trình cũng chưa chuyển đổi dữ liệu thành Tensor và chưa xử lý Intent Label.

### 3.1. Thuật toán gán nhãn BIO cho word

Ví dụ, xét câu:

```text
Bật đèn phòng khách sau 10 phút
```

Các Entity đã được lưu trong Dataset:

| Entity | Start | End | Type |
|---|---:|---:|---|
| đèn | 4 | 7 | TAG |
| phòng khách | 8 | 19 | TAG |
| 10 phút | 24 | 31 | SCHEDULED_DELAY |

Sau hai công đoạn xử lý trước đó, ta đã có danh sách word cùng character offset.

Đầu tiên, khởi tạo nhãn O cho tất cả các word.

Sau đó duyệt lần lượt từng Entity, so sánh offset của Entity với offset của từng word để tìm ra các word nằm hoàn toàn bên trong Entity đó.

Điều kiện để một word thuộc Entity:

```python
word.start >= entity.start and word.end <= entity.end
```

Ví dụ, khi xét Entity `10 phút` có offset [24, 31), thuật toán tìm được 2 word:

| Word | Start | End | Nhãn được gán |
|---|---:|---:|---|
| 10 | 24 | 26 | B-SCHEDULED_DELAY |
| phút | 27 | 31 | I-SCHEDULED_DELAY |

Word đầu tiên của Entity được gán nhãn B, các word còn lại được gán nhãn I.

Cứ tiếp tục như vậy với tất cả các Entity, ta thu được:

| Word ID | Word | Start | End | TAG Label | Schedule Label |
|---:|---|---:|---:|---|---|
| 0 | Bật | 0 | 3 | O | O |
| 1 | đèn | 4 | 7 | B-TAG | O |
| 2 | phòng_khách | 8 | 19 | B-TAG | O |
| 3 | sau | 20 | 23 | O | O |
| 4 | 10 | 24 | 26 | O | B-SCHEDULED_DELAY |
| 5 | phút | 27 | 31 | O | I-SCHEDULED_DELAY |

Đây chính là lúc sử dụng character offset đã xây dựng trong word_segment.py.

### 3.2. Ánh xạ nhãn BIO từ word xuống subword

Sau khi gán nhãn BIO cho từng word, vấn đề tiếp theo là PhoBERT xử lý ở cấp subword chứ không phải cấp word.

Ví dụ, giả sử word `phòng_khách` được Tokenizer chia thành 3 subword:

```python
["phòng_@@", "khá@@", "ch"]
```

Vậy cần gán nhãn BIO cho cả 3 subword hay chỉ gán nhãn cho một subword?

Trong dự án này, ta chỉ gán nhãn BIO cho subword đầu tiên của mỗi word, các subword còn lại được gán giá trị -100.

Để thực hiện việc này, sử dụng danh sách `word_ids` đã xây dựng trong phobert_tokenizer.py.

Giả sử ta có:

```python
word_ids = [None, 0, 1, 2, 2, 2, 3, 4, 5, None]
```

Thuật toán khởi tạo một Set có tên `saw` để lưu các Word ID đã gặp.

Sau đó duyệt lần lượt từng phần tử trong word_ids:

- Nếu Word ID là None thì gán -100.
- Nếu Word ID đã tồn tại trong saw thì gán -100.
- Nếu Word ID chưa xuất hiện thì lấy nhãn BIO của word tương ứng, đồng thời thêm Word ID vào saw.

Ví dụ, khi duyệt đến 3 subword của `phòng_khách`:

| Subword | Word ID | saw trước khi xử lý | Nhãn được gán |
|---|---:|---|---|
| phòng_@@ | 2 | {0, 1} | B-TAG |
| khá@@ | 2 | {0, 1, 2} | -100 |
| ch | 2 | {0, 1, 2} | -100 |

Như vậy, dù một word được chia thành bao nhiêu subword thì chỉ subword đầu tiên được sử dụng để tính Loss.

Giá trị -100 là giá trị được CrossEntropyLoss của PyTorch bỏ qua khi tính Loss.

Lưu ý: -100 không có nghĩa là loại bỏ subword khỏi đầu vào của PhoBERT. Các subword này vẫn được Encoder xử lý bình thường.

### 3.3. Chuyển nhãn BIO thành Label ID

Trong quá trình ánh xạ từ word xuống subword, chương trình đồng thời sử dụng label_maps.json để chuyển các nhãn BIO thành Label ID.

Ví dụ, với bảng ánh xạ:

```python
tag2id = {
    "O": 0,
    "B-TAG": 1,
    "I-TAG": 2
}
```

Kết quả thu được:

| Token | Word ID | TAG Label | TAG Label ID | Schedule Label |
|---|---:|---|---:|---|
| `<s>` | None | -100 | -100 | -100 |
| Bật | 0 | O | 0 | O |
| đèn | 1 | B-TAG | 1 | O |
| phòng_@@ | 2 | B-TAG | 1 | O |
| khá@@ | 2 | -100 | -100 | -100 |
| ch | 2 | -100 | -100 | -100 |
| sau | 3 | O | 0 | O |
| 10 | 4 | O | 0 | B-SCHEDULED_DELAY |
| phút | 5 | O | 0 | I-SCHEDULED_DELAY |
| `</s>` | None | -100 | -100 | -100 |

Kết quả của TAG Label:

```python
tag_labels = [-100, 0, 1, 1, -100, -100, 0, 0, 0, -100]
```

Thực hiện tương tự với time2id để thu được time_labels.

Lưu ý: Cách chia subword trong ví dụ trên chỉ mang tính minh họa.

### 3.4. Kiểm tra tính hợp lệ

Trong quá trình thực hiện, chương trình còn kiểm tra:

- Text trong Dataset phải khớp với original sau khi chuẩn hóa.
- Character offset của Entity phải hợp lệ.
- Ranh giới Entity không được cắt ngang word.
- Các Entity thuộc cùng một bộ nhãn không được chồng lấn tại cùng một word.

Nếu ranh giới Entity cắt ngang word thì không thể thực hiện gán nhãn BIO chính xác theo phương pháp trên.

Đây chính là nguyên nhân xuất hiện lỗi WORD_ENTITY_CONFLICT đã được xử lý trong công đoạn sàng lọc Dataset trước đó.

### 3.5. Các hàm chính

| Hàm | Chức năng |
|---|---|
| load_label_maps() | Đọc bảng ánh xạ nhãn từ label_maps.json |
| validate_entity_offsets() | Kiểm tra tính hợp lệ của offset |
| align_bio_for_word() | Gán nhãn BIO cho từng word dựa trên character offset |
| align_idBio_for_Subword() | Ánh xạ nhãn BIO xuống subword và chuyển thành Label ID |
| align_labels() | Gọi các hàm trên và trả về tag_labels, time_labels |

Như vậy, bản chất của Label Alignment là thực hiện hai lần ánh xạ:

- Sử dụng character offset để ánh xạ Entity xuống word.
- Sử dụng word_ids để ánh xạ nhãn của word xuống subword.

Kết quả cuối cùng là hai danh sách tag_labels và time_labels để sử dụng khi tính Loss trong quá trình huấn luyện.

## 4. Chuẩn bị dữ liệu huấn luyện - preprocessing/getdata/

### 4.1. Xây dựng Dataset - dataset.py

Trong quá trình huấn luyện mô hình, mỗi mẫu x1 trong Dataset đều cần được đưa qua 3 công đoạn xử lý đã xây dựng ở trên.

Ví dụ, một mẫu x1 trong Dataset:

```json
{
    "text": "Bật đèn phòng khách",
    "intent": "TURN_ON",
    "device_entities": [
        {"type": "TAG", "text": "đèn", "start": 4, "end": 7},
        {"type": "TAG", "text": "phòng khách", "start": 8, "end": 19}
    ],
    "schedule_entities": []
}
```

Quy trình xử lý một mẫu:

```text
x1 (Sample)
    ↓ Word Segmentation
x2 (SegmentedText)
    ↓ Tokenization
x3 (TokenizedText)
    ↓ Label Alignment (sử dụng thêm x1 và label_maps)
x4 (tag_labels, time_labels)
```

Sau khi thực hiện 3 công đoạn trên, ta thu được:

- x2: Câu đã được phân đoạn từ, danh sách word và character offset.
- x3: Kết quả token hóa, input_ids, attention_mask, word_ids và các thông tin được giữ lại từ x2.
- x4: Danh sách tag_labels và time_labels tương ứng với từng token.

Thay vì phải thực hiện thủ công quy trình trên với từng mẫu, ta sẽ tự động hóa quá trình này bằng cách xây dựng một class có tên `SmartHomeDataset`, kế thừa lớp Dataset của thư viện PyTorch.

```python
from torch.utils.data import Dataset

class SmartHomeDataset(Dataset):
```

Class này có nhiệm vụ đọc và lưu toàn bộ các mẫu từ file JSONL vào danh sách `self.samples`.

Đồng thời, xây dựng 2 phương thức:

| Phương thức | Chức năng |
|---|---|
| `__len__()` | Trả về tổng số mẫu trong Dataset |
| `__getitem__(index)` | Lấy mẫu tại vị trí index và đưa qua quy trình tiền xử lý |

Như vậy, khi cần lấy một mẫu bất kỳ, ví dụ:

```python
dataset[10]
```

Phương thức `__getitem__(10)` sẽ được gọi để lấy mẫu có index = 10, sau đó tự động đưa mẫu qua 3 công đoạn bằng cách gọi các phương thức và hàm đã xây dựng trước đó:

```python
x1 = self.samples[index]

x2 = self.segmenter.segment(x1["text"])
x3 = self.tokenizer.encode(x2)
x4 = align_labels(x1, x3, self.label_maps)
```

Đồng thời, lấy Intent của x1 và chuyển thành Label ID thông qua bảng ánh xạ `intent2id`:

```python
intent_id = self.label_maps["intent2id"][x1["intent"]]
```

Cuối cùng, kết hợp các thông tin thu được từ x1, x3 và x4, chuyển chúng về dạng Tensor bằng hàm `torch.tensor()` của PyTorch để phục vụ các phép tính trong quá trình huấn luyện.

```python
return {
    "input_ids": torch.tensor(x3.input_ids, dtype=torch.long),
    "attention_mask": torch.tensor(x3.attention_mask, dtype=torch.long),
    "intent_label": torch.tensor(intent_id, dtype=torch.long),
    "tag_labels": torch.tensor(x4["tag_labels"], dtype=torch.long),
    "time_labels": torch.tensor(x4["time_labels"], dtype=torch.long)
}
```

Ví dụ, với mẫu x1 ở trên, giả sử kết quả token hóa là:

```python
tokens = ["<s>", "Bật", "đèn", "phòng_@@", "khá@@", "ch", "</s>"]
```

Kết quả đầu ra của SmartHomeDataset:

| Thuộc tính | Tensor | Shape |
|---|---|---|
| input_ids | `[0, 1250, 2310, 4560, 820, 900, 2]` | [7] |
| attention_mask | `[1, 1, 1, 1, 1, 1, 1]` | [7] |
| intent_label | `0` | [] |
| tag_labels | `[-100, 0, 1, 1, -100, -100, -100]` | [7] |
| time_labels | `[-100, 0, 0, 0, -100, -100, -100]` | [7] |

Trong đó:

- `input_ids` và `attention_mask`: Đầu vào của PhoBERT Encoder.
- `intent_label`: Nhãn thực tế để tính Loss cho Intent Head.
- `tag_labels`: Nhãn thực tế để tính Loss cho Device TAG Head.
- `time_labels`: Nhãn thực tế để tính Loss cho Schedule Head.

Lưu ý: Cách chia subword và các Token ID trong ví dụ chỉ mang tính minh họa.

Như vậy, SmartHomeDataset không xây dựng thêm thuật toán tiền xử lý nào mà chỉ có nhiệm vụ tự động hóa 3 công đoạn đã xây dựng trước đó và chuyển kết quả thành Tensor.

Chương trình chỉ thực hiện tiền xử lý khi một mẫu được lấy theo index, không thực hiện tiền xử lý toàn bộ Dataset ngay khi khởi tạo.

Tuy nhiên, tại thời điểm này ta mới chỉ thu được Tensor của từng mẫu riêng lẻ. Để có thể đưa đồng thời nhiều mẫu vào mô hình, công đoạn tiếp theo cần sử dụng DataLoader để gom các mẫu thành batch và thực hiện padding.


### 4.2. Xây dựng DataLoader - dataloader.py

Sau khi xây dựng SmartHomeDataset để lấy từng mẫu dữ liệu và tự động hóa quá trình xử lý mẫu đó, ta cần sử dụng DataLoader để tự động lấy nhiều mẫu, gom thành batch và thực hiện padding, phục vụ việc đưa đồng thời nhiều mẫu vào mô hình.

Dự án xây dựng 2 hàm chính là `create_dataloader()` và `add_padding()`.

#### a. Hàm create_dataloader()

Hàm này có nhiệm vụ khởi tạo và trả về một đối tượng DataLoader có sẵn trong thư viện PyTorch.

```python
from torch.utils.data import DataLoader
```

Trong đó, tham số `dataset` chính là đối tượng SmartHomeDataset đã được trình bày ở phần 4.1.

```python
def create_dataloader(dataset: SmartHomeDataset, batch_size: int = 8):
```

Các tham số đáng chú ý khi khởi tạo DataLoader:

| Tham số | Giá trị | Chức năng |
|---|---|---|
| dataset | SmartHomeDataset | Đối tượng dùng để lấy và xử lý từng mẫu |
| batch_size | Mặc định 8 | Số mẫu tối đa trong một batch |
| shuffle | True nếu là tập Train | Xáo trộn thứ tự lấy mẫu |
| num_workers | 0 | Lấy và xử lý dữ liệu trong tiến trình chính |
| drop_last | False | Không loại bỏ batch cuối nếu chưa đủ số mẫu |
| collate_fn | Hàm add_padding() | Gom các mẫu thành batch và thực hiện padding |

Trong đó, phần quan trọng nhất là `collate_fn`, cho phép dự án sử dụng hàm `add_padding()` tự xây dựng để quy định cách gom các mẫu thành batch.

#### b. Hàm add_padding()

Do các câu có số lượng token khác nhau nên không thể trực tiếp gom các Tensor của nhiều mẫu thành một Tensor có kích thước thống nhất.

Ví dụ, giả sử lấy 2 mẫu từ SmartHomeDataset:

- Mẫu 1: "Bật đèn phòng khách" có 6 token.
- Mẫu 2: "Bật đèn phòng khách sau 10 phút" có 9 token.

Để gom 2 mẫu thành một batch, cần thêm 3 token padding vào cuối mẫu thứ nhất.

```text
Mẫu 1: [T1, T2, T3, T4, T5, T6, PAD, PAD, PAD]
Mẫu 2: [T1, T2, T3, T4, T5, T6, T7,  T8,  T9]
```

Như vậy, ta thu được một Tensor có kích thước [2, 9].

Chương trình chỉ padding đến độ dài của mẫu dài nhất trong batch, không padding tất cả các mẫu lên 256 token. Cách làm này được gọi là Dynamic Padding.

Do mỗi mẫu được trả về từ SmartHomeDataset chứa 5 Tensor nên cần quy định giá trị padding tương ứng:

| Tensor | Giá trị padding | Giải thích |
|---|---:|---|
| input_ids | pad_token_id (1) | ID của token padding trong PhoBERT |
| attention_mask | 0 | Đánh dấu vị trí padding |
| tag_labels | -100 | Bỏ qua khi tính Loss |
| time_labels | -100 | Bỏ qua khi tính Loss |
| intent_label | Không padding | Mỗi mẫu chỉ có một Intent |

Để thực hiện padding, dự án sử dụng hàm `pad_sequence()` có sẵn của PyTorch:

```python
from torch.nn.utils.rnn import pad_sequence
```

Ví dụ, gom và padding các input_ids:

```python
input_ids = pad_sequence(
    [sample["input_ids"] for sample in samples],
    batch_first=True,
    padding_value=pad_token_id
)
```

Thực hiện tương tự với attention_mask, tag_labels và time_labels, chỉ khác giá trị padding.

Riêng intent_label không cần padding mà chỉ cần sử dụng `torch.stack()` để gom các Intent Label thành một Tensor.

**Đầu vào của add_padding():**

- samples: Danh sách các mẫu đã được xử lý bởi SmartHomeDataset.
- pad_token_id: ID của token padding, được lấy từ PhoBERT Tokenizer.

**Đầu ra:** Dictionary chứa 5 Tensor đã được gom thành batch.

#### c. Cách sử dụng DataLoader

Đầu tiên, khởi tạo SmartHomeDataset và DataLoader:

```python
segmenter = WordSegmenter()
tokenizer = PhoBERTTokenizer()

dataset = SmartHomeDataset(split="train", segmenter=segmenter, tokenizer=tokenizer)

train_loader = create_dataloader(dataset, batch_size=8)
```

Sau đó, để lấy một batch dữ liệu:

```python
batch = next(iter(train_loader))
```

Khi thực hiện câu lệnh trên, DataLoader sẽ tự động:

1. Chọn 8 index trong Dataset.
2. Gọi __getitem__() của SmartHomeDataset để lấy và xử lý từng mẫu.
3. Đưa danh sách 8 mẫu thu được vào hàm add_padding().
4. Trả về batch chứa 5 Tensor.

Ví dụ, nếu mẫu dài nhất trong batch có 15 token thì đầu ra có kích thước:

| Tensor | Shape |
|---|---|
| input_ids | [8, 15] |
| attention_mask | [8, 15] |
| intent_label | [8] |
| tag_labels | [8, 15] |
| time_labels | [8, 15] |

Trong quá trình huấn luyện, chỉ cần duyệt DataLoader:

```python
for batch in train_loader:
    # Đưa batch vào mô hình
    # Tính Loss
    # Cập nhật trọng số
```

Ví dụ, tập Train có 6556 mẫu và batch_size = 8 thì DataLoader sẽ tạo ra 820 batch, trong đó 819 batch đầu chứa 8 mẫu và batch cuối chứa 4 mẫu.

Như vậy, SmartHomeDataset tự động hóa quá trình xử lý từng mẫu, còn DataLoader tự động hóa quá trình lấy nhiều mẫu, thực hiện padding và gom thành batch.


## 5. Xây dựng mô hình - nlp/model.py

Sau khi xây dựng được DataLoader, ta đã có một đối tượng có nhiệm vụ xáo trộn thứ tự lấy mẫu trong tập dữ liệu huấn luyện rồi lấy B mẫu dữ liệu. Mỗi mẫu đều được xử lý qua quy trình đã trình bày trước đó, sau đó được thêm padding và gom thành batch.

Công việc cuối cùng cần làm là xây dựng một class đại diện cho mô hình mà hệ thống đang cần xây dựng - SmartHomePhoBERT, dựa trên kiến trúc đã trình bày ở phần I, bao gồm một PhoBERT Encoder dùng chung và 3 Classification Head.

Để xây dựng class này, chương trình import torch.nn, là một module của PyTorch cung cấp các thành phần để xây dựng mạng neural, đồng thời import AutoModel từ thư viện Transformers.

```python
import torch.nn as nn
from transformers import AutoModel
```

- `nn.Module`: Lớp cơ sở để xây dựng mô hình mạng neural.
- `nn.Linear`: Tầng thực hiện phép biến đổi tuyến tính y = Wx + b.
- `nn.Dropout`: Giúp đặt ngẫu nhiên một tỷ lệ các giá trị kích hoạt về 0 khi Training.
- `nn.CrossEntropyLoss`: Hàm tính Loss cho bài toán phân loại, được sử dụng trong phần kiểm thử.
- `AutoModel`: Tải kiến trúc và trọng số pretrained của PhoBERT.

Phần sau đây sẽ trình bày chi tiết quy trình xây dựng lớp SmartHomePhoBERT.

### 5.1. Xây dựng class SmartHomePhoBERT

Định nghĩa class SmartHomePhoBERT kế thừa nn.Module:

```python
class SmartHomePhoBERT(nn.Module):
```

Việc kế thừa nn.Module giúp mô hình sử dụng được các phương thức có sẵn của PyTorch như:

- `parameters()`: Lấy các tham số của mô hình.
- `state_dict()`: Lấy Dictionary chứa tham số và các buffer được lưu của mô hình.
- `load_state_dict()`: Nạp lại trạng thái mô hình đã lưu.
- `requires_grad_()`: Bật hoặc tắt việc tính gradient cho các tham số.
- `train()`: Chuyển mô hình sang chế độ Training.
- `eval()`: Chuyển mô hình sang chế độ Evaluation.
- `to()`: Chuyển mô hình sang thiết bị tính toán như CPU hay GPU.
- `zero_grad()`: Xóa hoặc đặt lại gradient từ lần Backward trước.

Dự án chỉ cần định nghĩa hàm khởi tạo `__init__()`, quy định cách dữ liệu đi qua mô hình trong hàm `forward()` và ghi đè phương thức `train()`.

#### a. Phương thức __init__()

Trong hàm khởi tạo, chương trình thực hiện tải PhoBERT Encoder, lấy hidden_size và khởi tạo Dropout cùng 3 Classification Head:

```python
super().__init__()

self.encoder = AutoModel.from_pretrained(model_name, add_pooling_layer=False)
hidden_size = self.encoder.config.hidden_size

self.dropout = nn.Dropout(0.1)

self.intent_head = nn.Linear(hidden_size, num_intents)
self.tag_head = nn.Linear(hidden_size, num_tag_labels)
self.time_head = nn.Linear(hidden_size, num_time_labels)
```

Với các tham số mặc định, 3 Head lần lượt thực hiện ánh xạ vector có 768 chiều sang vector có 6, 3 và 9 chiều.

Sau đó, nếu có yêu cầu đóng băng Encoder thì thực hiện:

```python
self.freeze_encoder = freeze_encoder

if self.freeze_encoder:
    self.encoder.requires_grad_(False)
    self.encoder.eval()
```

Trong đó, `requires_grad_(False)` có nhiệm vụ đóng băng các tham số của Encoder, còn `eval()` giúp vô hiệu hóa Dropout bên trong Encoder.

#### b. Ghi đè phương thức train()

Bình thường trong PyTorch, khi gọi `model.train()`, PyTorch sẽ chuyển toàn bộ mô hình sang chế độ Training, nghĩa là PhoBERT Encoder cũng chuyển sang Training Mode mặc dù trọng số đã bị đóng băng.

Điều này khiến Dropout bên trong Encoder hoạt động trở lại.

Do đó, dự án ghi đè phương thức train() của lớp cha và đặt lại chế độ của Encoder về Evaluation nếu Encoder đang bị đóng băng.

```python
def train(self, mode: bool = True):
    super().train(mode)

    if self.freeze_encoder:
        self.encoder.eval()

    return self
```

Như vậy, Encoder vừa được đóng băng trọng số, vừa duy trì chế độ Evaluation trong quá trình Training, còn 3 Head không bị đóng băng vẫn có thể tính gradient và được Optimizer cập nhật trọng số bình thường.

### 5.2. Phương thức forward()

Sau khi lấy một batch từ DataLoader, ta thu được một Dictionary chứa 5 Tensor:

| Tensor | Shape |
|---|---|
| input_ids | [B, L] |
| attention_mask | [B, L] |
| intent_label | [B] |
| tag_labels | [B, L] |
| time_labels | [B, L] |

Trong đó, B là số mẫu trong batch và L là số token của mẫu dài nhất trong batch. Sau khi thực hiện padding, tất cả các mẫu đều có độ dài L.

Tuy nhiên, để đưa dữ liệu qua mô hình, ta chỉ cần lấy 2 Tensor là input_ids và attention_mask.

Ví dụ, xét một batch gồm 2 câu với B = 2 và L = 9:

```python
input_ids = torch.tensor([
    [0, 24583, 1690, 292, 336, 2, 1, 1, 1],
    [0, 24583, 1690, 292, 336, 12, 504, 436, 2]
])

attention_mask = torch.tensor([
    [1, 1, 1, 1, 1, 1, 0, 0, 0],
    [1, 1, 1, 1, 1, 1, 1, 1, 1]
])
```

Phương thức forward() sẽ nhận 2 Tensor này và "cho đi qua" Encoder:

```python
def forward(self, input_ids, attention_mask):
    outputs = self.encoder(input_ids=input_ids, attention_mask=attention_mask)
```

"Cho đi qua" Encoder ở đây có nghĩa là tiến hành các phép tính có trong PhoBERT Encoder đã trình bày ở phần I.

Sau khi thực hiện các phép tính, mỗi token sẽ được biểu diễn bằng một vector gồm 768 giá trị.

Do đó, từ đầu vào là Tensor 2 chiều gồm B mẫu, mỗi mẫu có L Token ID, ta thu được một đối tượng outputs chứa Tensor 3 chiều gồm B mẫu, mỗi mẫu có L phần tử, nhưng mỗi phần tử lúc này lại là một vector gồm 768 giá trị.

Tensor này được lấy ra thông qua:

```python
hidden_states = outputs.last_hidden_state
```

Ví dụ, với batch ở trên:

```text
input_ids.shape     = [2, 9]
hidden_states.shape = [2, 9, 768]
```

Có thể hình dung hidden_states có dạng:

```python
hidden_states = [
    [V00, V01, V02, V03, V04, V05, V06, V07, V08],
    [V10, V11, V12, V13, V14, V15, V16, V17, V18]
]
```

Trong đó, mỗi Vij là một vector gồm 768 giá trị, ví dụ:

```python
V00 = [0.125, -0.328, 0.642, ..., 0.215]
V01 = [0.421, 0.128, 0.312, ..., -0.521]
```

Cuối cùng, ta chỉ cần lấy các vector cần thiết từ hidden_states rồi đưa qua 3 Classification Head đã khai báo.

#### a. Intent Head

Trước tiên, lấy ra cls_vector:

```python
cls_vector = hidden_states[:, 0, :]
```

Ý nghĩa của phép truy xuất trên:

- Dấu `:` đầu tiên: Lấy tất cả các câu trong batch.
- Giá trị `0`: Chỉ lấy phần tử đầu tiên của mỗi câu.
- Dấu `:` cuối cùng: Lấy toàn bộ 768 giá trị của vector.

Với ví dụ trên, ta thu được:

```python
cls_vector = [
    V00,
    V10
]
```

Đây chính là B vector của token `<s>` được sử dụng để biểu diễn ngữ cảnh của toàn bộ câu.

Ta đưa cls_vector vào Intent Head thông qua Dropout:

```python
intent_logits = self.intent_head(self.dropout(cls_vector))
```

Ví dụ, giả sử Intent Head trả về:

```python
intent_logits = [
    [3.2, 0.8, -1.2, 0.4, -0.5, 0.1],
    [2.8, 0.3, -0.9, 0.2, -0.1, 0.5]
]
```

Mỗi hàng chứa 6 điểm dự đoán tương ứng với 6 Intent của một câu.

Như vậy, intent_logits có shape [B, 6].

#### b. Device TAG Head và Schedule Head

Với nhánh tag_head và time_head thì đầu vào là toàn bộ hidden_states, tức là B câu, mỗi câu có L token và mỗi token được biểu diễn bằng một vector gồm 768 giá trị.

```python
tag_logits = self.tag_head(self.dropout(hidden_states))
time_logits = self.time_head(self.dropout(hidden_states))
```

Mỗi vector này sẽ được ánh xạ sang vector y thông qua phép biến đổi y = Wx + b và thu được:

- Với tag_head: Vector gồm 3 điểm dự đoán tương ứng với O, B-TAG, I-TAG.
- Với time_head: Vector gồm 9 điểm dự đoán tương ứng với 9 nhãn BIO của Schedule Entity.

Ví dụ, giả sử vector V01 sau khi đi qua tag_head thu được:

```python
[0.5, 4.2, -1.3]
```

Thì đây lần lượt là logits của O, B-TAG và I-TAG.

PyTorch tự động thực hiện phép biến đổi Linear trên chiều cuối cùng của Tensor nên không cần duyệt thủ công từng vector.

Kết quả thu được:

| Tensor | Shape |
|---|---|
| hidden_states | [B, L, 768] |
| tag_logits | [B, L, 3] |
| time_logits | [B, L, 9] |

Cuối cùng, phương thức forward() trả về:

```python
return {
    "intent_logits": intent_logits,
    "tag_logits": tag_logits,
    "time_logits": time_logits
}
```

Các giá trị vector và logits trong ví dụ trên chỉ mang tính minh họa.

### 5.3. Cách sử dụng mô hình

Sau khi xây dựng xong SmartHomeDataset, DataLoader và SmartHomePhoBERT, việc đưa một batch dữ liệu qua mô hình được thực hiện như sau:

```python
model = SmartHomePhoBERT(freeze_encoder=True)

batch = next(iter(train_loader))

outputs = model(
    input_ids=batch["input_ids"],
    attention_mask=batch["attention_mask"]
)
```

Khi gọi model(...), PyTorch sẽ thực hiện phương thức forward() thông qua cơ chế gọi của nn.Module.

Kết quả:

```python
intent_logits = outputs["intent_logits"]
tag_logits = outputs["tag_logits"]
time_logits = outputs["time_logits"]
```

Trong quá trình Training, các logits này sẽ được sử dụng cùng với intent_label, tag_labels và time_labels của batch để tính Loss.

Trong quá trình Inference, các logits sẽ được sử dụng để xác định nhãn dự đoán, sau đó giải mã và ghép các nhãn BIO thành các Entity hoàn chỉnh.
