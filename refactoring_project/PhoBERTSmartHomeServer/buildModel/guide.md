# HƯỚNG DẪN SỬ DỤNG PY-VNCORENLP, TRANSFORMERS VÀ TORCH

# I. PY-VNCORENLP

## 1. VnCoreNLP()

Khởi tạo đối tượng VnCoreNLP từ các file model trên Disk.

```python
import py_vncorenlp

segmenter = py_vncorenlp.VnCoreNLP(annotators=["wseg"], save_dir="D:/vncorenlp")
```

Tham số:
- annotators: Danh sách chức năng cần sử dụng, wseg là phân đoạn từ.
- save_dir: Đường dẫn chứa model.

Output: Đối tượng VnCoreNLP.

## 2. word_segment()

Phân đoạn từ tiếng Việt.

```python
result = segmenter.word_segment("Bật điều hòa phòng khách")
```

Input: Chuỗi văn bản.

Output: list[str], ví dụ:

```python
["Bật điều_hòa phòng_khách"]
```

Chuyển thành chuỗi để đưa vào PhoBERT Tokenizer:

```python
text = " ".join(result)
```


# II. TRANSFORMERS

## 1. AutoTokenizer.from_pretrained()

Khởi tạo Tokenizer từ các file từ vựng và cấu hình đã tải.

```python
from transformers import AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained("vinai/phobert-base-v2", local_files_only=True)
```

Tham số:
- pretrained_model_name_or_path: Tên model hoặc đường dẫn thư mục chứa model.
- local_files_only: True thì chỉ sử dụng file trên máy.

Output: Đối tượng Tokenizer.

## 2. tokenizer.tokenize()

Phân tách văn bản thành các Subword Token.

```python
tokens = tokenizer.tokenize("bật đèn phòng_khách")
```

Input: str.

Output: list[str], ví dụ:

```python
["bật", "đèn", "phòng_@@", "khách"]
```

## 3. tokenizer.convert_tokens_to_ids()

Ánh xạ Token dạng chữ thành Token ID.

```python
ids = tokenizer.convert_tokens_to_ids(tokens)
```

Input: list[str].

Output: list[int], ví dụ:

```python
[125, 356, 789, 456]
```

## 4. tokenizer.convert_ids_to_tokens()

Thực hiện ngược lại hàm trên.

```python
tokens = tokenizer.convert_ids_to_tokens(ids)
```

Input: list[int].

Output: list[str].

## 5. tokenizer.encode()

Kết hợp Tokenization và chuyển Token thành ID.

```python
input_ids = tokenizer.encode(text, add_special_tokens=True)
```

Tham số:
- text: Văn bản đầu vào.
- add_special_tokens: Thêm các token đặc biệt như <s> và </s>.

Output: list[int].

## 6. tokenizer()

Thực hiện Tokenization, tạo Token ID, Attention Mask và Padding nếu được yêu cầu.

```python
inputs = tokenizer(text, padding=True, truncation=True, max_length=256, return_tensors="pt")
```

Tham số:
- text: Một câu hoặc danh sách các câu.
- padding: Padding theo câu dài nhất trong Batch.
- truncation: Cắt bớt nếu vượt quá max_length.
- max_length: Số Token tối đa.
- return_tensors="pt": Trả về PyTorch Tensor.

Output: Đối tượng BatchEncoding, truy cập tương tự Dictionary.

```python
input_ids = inputs["input_ids"]
attention_mask = inputs["attention_mask"]
```

Shape:
- input_ids: (B, L).
- attention_mask: (B, L).

B là Batch size, L là số Token mỗi câu sau Padding.

Quan hệ: tokenizer() cung cấp đầu vào cho PhoBERT Encoder.

## 7. AutoModel.from_pretrained()

Khởi tạo Encoder và nạp trọng số pretrained.

```python
from transformers import AutoModel

encoder = AutoModel.from_pretrained("vinai/phobert-base-v2", local_files_only=True)
```

Tham số tương tự AutoTokenizer.from_pretrained().

Output: Đối tượng Model kế thừa nn.Module.

Một số thuộc tính:

```python
encoder.config.hidden_size
encoder.config.num_hidden_layers
encoder.config.num_attention_heads
```

## 8. encoder()

Gọi Forward của PhoBERT Encoder.

```python
outputs = encoder(input_ids=input_ids, attention_mask=attention_mask)

hidden_states = outputs.last_hidden_state
```

Input:
- input_ids: (B, L).
- attention_mask: (B, L).

Output:
- last_hidden_state: (B, L, 768).

Quan hệ: last_hidden_state là đầu vào của các Head tự xây dựng.


# III. PYTORCH - TENSOR

## 1. torch.tensor()

Khởi tạo Tensor từ dữ liệu Python.

```python
x = torch.tensor([1, 2, 3], dtype=torch.long)
```

Tham số:
- data: Dữ liệu đầu vào.
- dtype: Kiểu dữ liệu.
- device: Thiết bị lưu Tensor.

Output: Tensor.

Kiểu dữ liệu thường dùng:
- torch.long: Token ID, Label ID.
- torch.float32: Trọng số, Logits, vector biểu diễn.

## 2. tensor.reshape()

Thay đổi kích thước Tensor.

```python
logits = logits.reshape(-1, 3)
```

Input: Tensor có shape (B, L, 3).

Output: Tensor có shape (B*L, 3).

Tham số -1: Cho phép PyTorch tự tính kích thước chiều đó.

## 3. tensor.unsqueeze()

Thêm một chiều có kích thước bằng 1.

```python
x = torch.tensor([1, 2, 3])
y = x.unsqueeze(0)
```

Shape: (3,) -> (1, 3).

## 4. tensor.squeeze()

Loại bỏ chiều có kích thước bằng 1.

```python
y = y.squeeze(0)
```

Shape: (1, 3) -> (3,).

## 5. tensor.argmax()

Lấy Index của phần tử lớn nhất theo một chiều.

```python
logits = torch.tensor([[0.2, 0.8, 0.3], [0.9, 0.2, 0.1]])

predictions = logits.argmax(dim=-1)
```

Tham số:
- dim=-1: Xét chiều cuối cùng.

Output:

```python
tensor([1, 0])
```

Quan hệ: Chuyển Logits thành Label ID dự đoán.

## 6. torch.softmax()

Chuyển Logits thành xác suất.

```python
probabilities = torch.softmax(logits, dim=-1)
```

Input: Logits.

Output: Tensor xác suất có cùng Shape với Logits.

Tổng xác suất trên chiều được chọn bằng 1.

Không cần gọi Softmax trước CrossEntropyLoss.

## 7. tensor.item()

Chuyển Tensor chứa đúng một phần tử thành giá trị Python.

```python
value = loss.item()
```

Output: int hoặc float tùy kiểu dữ liệu.

Thường dùng để thống kê Loss.

## 8. tensor.tolist()

Chuyển Tensor thành dữ liệu Python.

```python
predictions = torch.tensor([0, 1, 2])

result = predictions.tolist()
```

Output:

```python
[0, 1, 2]
```

## 9. tensor.to()

Chuyển Tensor sang thiết bị hoặc kiểu dữ liệu khác.

```python
x = x.to("cuda")
x = x.to("cpu")
```

Output: Tensor kết quả.

## 10. Các thuộc tính và phương thức kiểm tra Tensor

```python
x.shape       # Kích thước từng chiều
x.ndim        # Số chiều
x.dtype       # Kiểu dữ liệu
x.device      # Thiết bị lưu Tensor
x.numel()     # Tổng số phần tử
x.size(-1)    # Kích thước chiều cuối cùng
```


# IV. PYTORCH - XÂY DỰNG MODEL

## 1. nn.Module

Class cơ sở để xây dựng Model.

```python
import torch.nn as nn

class MyModel(nn.Module):

    def __init__(self):
        super().__init__()
        self.head = nn.Linear(768, 3)

    def forward(self, x):
        return self.head(x)
```

Sử dụng:

```python
model = MyModel()
logits = model(x)
```

Khi gọi model(x), nn.Module sẽ điều phối việc thực hiện forward(x).

## 2. nn.Linear()

Khởi tạo lớp thực hiện phép tính Wx + b.

```python
head = nn.Linear(768, 3)
```

Tham số:
- in_features: Số chiều đầu vào.
- out_features: Số chiều đầu ra.
- bias: Có sử dụng bias không, mặc định True.

Output: Đối tượng Linear.

Sử dụng:

```python
logits = head(hidden_states)
```

Input: (B, L, 768).

Output: (B, L, 3).

Trọng số được lưu tại:

```python
head.weight       # (3, 768)
head.bias         # (3,)
head.weight.grad  # Gradient của W
head.bias.grad    # Gradient của b
```

## 3. model.parameters()

Truy xuất các đối tượng Parameter của Model.

```python
for param in model.parameters():
    print(param.shape)
```

Output: Iterator chứa các Parameter.

Quan hệ: Được truyền vào Optimizer để xác định những trọng số cần cập nhật.

## 4. model.named_parameters()

Tương tự parameters() nhưng trả thêm tên Parameter.

```python
for name, param in model.named_parameters():
    print(name, param.shape)
```

## 5. model.requires_grad_()

Cho phép hoặc không cho phép tính Gradient.

```python
model.requires_grad_(False)
model.tag_head.requires_grad_(True)
```

Quan hệ: Chỉ mở Gradient cho Head cần Training.

## 6. model.to()

Chuyển các Parameter và Buffer của Model sang thiết bị.

```python
model.to("cuda")
```

Model và Tensor đầu vào cần nằm trên thiết bị tương thích.


# V. PYTORCH - TRAINING

## 1. nn.CrossEntropyLoss()

Khởi tạo hàm Loss cho bài toán phân loại.

```python
criterion = nn.CrossEntropyLoss(ignore_index=-100)
```

Tham số:
- ignore_index: Label ID cần bỏ qua.
- reduction: Cách tổng hợp Loss, mặc định là mean.

Sử dụng:

```python
loss = criterion(logits, labels)
```

Input:
- logits: (N, C).
- labels: (N,).

N là số mẫu hoặc Token, C là số Class.

Output: Tensor vô hướng nếu reduction="mean".

Quan hệ: loss liên kết với logits và các Parameter thông qua Computational Graph.

## 2. torch.optim.AdamW()

Khởi tạo Optimizer.

```python
optimizer = torch.optim.AdamW(head.parameters(), lr=0.001, weight_decay=0.01)
```

Tham số:
- params: Các Parameter cần cập nhật.
- lr: Learning Rate.
- weight_decay: Hệ số Weight Decay.

Output: Đối tượng Optimizer.

Optimizer giữ tham chiếu trực tiếp đến W, b của Head.

## 3. optimizer.zero_grad()

Xóa Gradient cũ trước khi Training Batch tiếp theo.

```python
optimizer.zero_grad(set_to_none=True)
```

Tham số:
- set_to_none=True: Đưa thuộc tính .grad về None.

## 4. loss.backward()

Tính Gradient của Loss theo từng Parameter.

```python
loss.backward()
```

Kết quả được lưu vào:

```python
head.weight.grad
head.bias.grad
```

Không cập nhật giá trị W, b.

## 5. optimizer.step()

Đọc Gradient của các Parameter và cập nhật trọng số.

```python
optimizer.step()
```

Quan hệ giữa các hàm:

```python
optimizer.zero_grad()
logits = head(x)
loss = criterion(logits, labels)
loss.backward()
optimizer.step()
```

loss.backward() ghi Gradient vào Parameter.grad.

optimizer.step() đọc Gradient từ chính Parameter.grad đó.


# VI. PYTORCH - DATASET VÀ DATALOADER

## 1. Dataset

Class cơ sở đại diện cho tập dữ liệu.

```python
from torch.utils.data import Dataset

class MyDataset(Dataset):

    def __init__(self):
        self.samples = [...]

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, index):
        return self.samples[index]
```

- __init__(): Chuẩn bị dữ liệu.
- __len__(): Trả về số mẫu.
- __getitem__(): Lấy mẫu theo Index.

## 2. DataLoader()

Lấy dữ liệu từ Dataset và gom thành Batch.

```python
from torch.utils.data import DataLoader

loader = DataLoader(dataset, batch_size=8, shuffle=True, num_workers=0, drop_last=False, collate_fn=add_padding)
```

Tham số:
- dataset: Đối tượng Dataset.
- batch_size: Số mẫu mỗi Batch.
- shuffle: Có xáo trộn dữ liệu không.
- num_workers: Số tiến trình phụ tải dữ liệu.
- drop_last: Có bỏ Batch cuối nếu thiếu mẫu không.
- collate_fn: Hàm gom các Sample thành Batch.

Sử dụng:

```python
for batch in loader:
    print(batch)
```

DataLoader gọi __getitem__() của Dataset để lấy dữ liệu.

## 3. torch.stack()

Gom các Tensor có cùng Shape thành một Tensor có thêm một chiều.

```python
a = torch.tensor([1, 2])
b = torch.tensor([3, 4])

result = torch.stack([a, b])
```

Output:

```python
tensor([[1, 2], [3, 4]])
```

Thường dùng để gom Intent Label.

## 4. pad_sequence()

Gom các Tensor khác độ dài thành một Batch bằng Padding.

```python
from torch.nn.utils.rnn import pad_sequence

a = torch.tensor([1, 2, 3])
b = torch.tensor([4, 5])

result = pad_sequence([a, b], batch_first=True, padding_value=0)
```

Tham số:
- sequences: Danh sách Tensor.
- batch_first: Đặt chiều Batch ở đầu.
- padding_value: Giá trị Padding.

Output:

```python
tensor([[1, 2, 3], [4, 5, 0]])
```

Quan hệ: Sử dụng bên trong collate_fn của DataLoader.


# VII. PYTORCH - VALIDATION VÀ INFERENCE

## 1. model.train()

Chuyển Model sang Training Mode.

```python
model.train()
```

Các Layer như Dropout hoạt động theo chế độ Training.

## 2. model.eval()

Chuyển Model sang Evaluation Mode.

```python
model.eval()
```

Tắt Dropout nhưng không tự động tắt Gradient.

## 3. torch.no_grad()

Tắt việc xây dựng đồ thị tính Gradient trong khối lệnh.

```python
with torch.no_grad():
    outputs = encoder(input_ids, attention_mask=attention_mask)
```

Có thể sử dụng khi Forward qua Encoder đã đóng băng để Training Head.

## 4. torch.inference_mode()

Tắt cơ chế ghi nhận Gradient và một số cơ chế theo dõi Tensor để tối ưu Inference.

```python
model.eval()

with torch.inference_mode():
    outputs = model(input_ids, attention_mask)
```

Sử dụng khi Validation, Testing và Inference.


# VIII. PYTORCH - LƯU VÀ NẠP TRỌNG SỐ

## 1. model.state_dict()

Truy xuất Dictionary chứa Parameter và các Buffer cần lưu.

```python
weights = head.state_dict()
```

Đối với Linear Head, Dictionary gồm weight và bias.

## 2. torch.save()

Lưu đối tượng xuống Disk.

```python
torch.save(head.state_dict(), "head.pt")
```

Input:
- Đối tượng cần lưu.
- Đường dẫn file.

## 3. torch.load()

Đọc đối tượng đã lưu từ Disk.

```python
weights = torch.load("head.pt", map_location="cpu", weights_only=True)
```

Tham số:
- Đường dẫn file.
- map_location: Thiết bị nạp Tensor.
- weights_only: Sử dụng chế độ nạp hạn chế.

Output: Đối tượng đã lưu, trong trường hợp này là Dictionary trọng số.

## 4. model.load_state_dict()

Nạp giá trị Parameter và Buffer vào Model.

```python
head.load_state_dict(weights)
```

Quan hệ giữa các hàm:

```python
# Lưu trọng số
torch.save(head.state_dict(), "head.pt")

# Nạp trọng số
weights = torch.load("head.pt", map_location="cpu", weights_only=True)
head.load_state_dict(weights)
```

Kiến trúc Head phải tương thích với trọng số được lưu.


# IX. PYTORCH - KIỂM TRA THIẾT BỊ

## 1. torch.cuda.is_available()

Kiểm tra có thể sử dụng CUDA hay không.

```python
available = torch.cuda.is_available()
```

Output: bool.

## 2. torch.device()

Tạo đối tượng đại diện cho thiết bị tính toán.

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
```

Quan hệ:

```python
model.to(device)
input_ids = input_ids.to(device)
labels = labels.to(device)
```