# TRIỂN KHAI QUY TRÌNH HUẤN LUYỆN MÔ HÌNH NLP

## 1. Chiến lược huấn luyện

Dự án triển khai quy trình huấn luyện mô hình NLP theo phương pháp
Head-only Training, nghĩa là giữ nguyên trọng số của PhoBERT-base-v2
Encoder và chỉ cập nhật trọng số của ba Head: Intent, Tag và Time.

Dự án tiến hành 6 lần huấn luyện, mỗi lần được định danh bằng
một run_name và có bộ cấu hình riêng, bao gồm các tham số như
learning_rate, batch_size, số epoch và Head cần huấn luyện.

### 1.1. Quy trình huấn luyện

Quy trình huấn luyện gồm:

1. Đọc cấu hình và khởi tạo mô hình.
2. Chuẩn bị dữ liệu thông qua Dataset và DataLoader.
3. Thực hiện Forward Pass, tính Loss, Backward Pass và cập nhật trọng số.
4. Lưu checkpoint của từng Head sau mỗi epoch.
5. Lưu lịch sử huấn luyện.

Hàm mất mát được sử dụng là Cross-Entropy Loss, kết hợp với
bộ tối ưu AdamW.

### 1.2. Kiểm định mô hình (Validation)

Các checkpoint được đánh giá trên tập Validation thông qua
những chỉ số sau:

| Head | Chỉ số đánh giá |
|---|---|
| Intent | Accuracy, Precision, Recall, Macro F1 |
| Tag | Entity-level Precision, Recall, F1 |
| Time | Entity-level Precision, Recall, F1 |

### 1.3. So sánh và lựa chọn mô hình

Dự án tiến hành 6 lần huấn luyện với các cấu hình khác nhau.
Sau đó, so sánh kết quả Validation để lựa chọn checkpoint
tốt nhất cho từng Head.

Do trọng số của Encoder được giữ nguyên nên các Head có thể
được lựa chọn từ những lần huấn luyện khác nhau, với điều kiện
sử dụng cùng kiến trúc, Encoder và bảng ánh xạ nhãn tương thích.

Mô hình cuối cùng được lưu trữ dưới dạng:

```text
final_model/
├── config.json
├── label_maps.json
├── intent.pt
├── tag.pt
└── time.pt
```

### 1.4. Kiểm thử mô hình (Testing)

Sau khi lựa chọn ba bộ trọng số tốt nhất cho ba Head,
tiến hành đánh giá mô hình trên tập Test độc lập.

Tập Test không được sử dụng trong quá trình huấn luyện
và lựa chọn checkpoint.


## 2. Chương trình huấn luyện (train.py)

Từ chiến lược trên, dự án xây dựng các chương trình để thực hiện
từng giai đoạn trong quy trình huấn luyện, kiểm định, so sánh
và kiểm thử mô hình.

Đầu tiên là chương trình train.py.

Chương trình này đóng vai trò điều phối toàn bộ quá trình huấn luyện
mô hình. Chương trình cho phép lựa chọn huấn luyện một Head riêng lẻ
hoặc lần lượt cả ba Head, quản lý cấu hình, chuẩn bị dữ liệu,
khởi tạo mô hình và lưu trữ kết quả của mỗi lần huấn luyện.

### B1. Khởi tạo cấu hình huấn luyện

```python
config = TrainingConfig()
```

TrainingConfig là lớp quản lý tập trung các tham số huấn luyện:

| Tham số | Ý nghĩa |
|---|---|
| run_name | Tên định danh của lần huấn luyện |
| head_name | Head cần huấn luyện: intent, tag, time hoặc all |
| epochs | Số vòng huấn luyện |
| batch_size | Số mẫu dữ liệu trong mỗi batch |
| learning_rate | Tốc độ học |
| weight_decay | Hệ số suy giảm trọng số |
| device | Thiết bị tính toán |
| seed | Giá trị khởi tạo bộ sinh số ngẫu nhiên |

Ngoài ra, lớp này còn quản lý các đường dẫn tới dữ liệu,
bảng ánh xạ nhãn và thư mục lưu kết quả.

### B2. Chuẩn bị trước khi huấn luyện

#### Xác định thiết bị tính toán và thiết lập Seed

```python
device = get_device(config.device)
set_seed(config.seed)
```

Xác định thiết bị tính toán được sử dụng là CPU hoặc GPU.
Thiết lập Seed nhằm tăng khả năng tái lập kết quả thực nghiệm.

#### Xác định vị trí lưu trữ kết quả

```python
checkpoint_dir = Path(config.checkpoint_dir) / config.run_name
report_dir = Path(config.report_dir) / config.run_name
```

- checkpoint_dir: lưu trọng số các Head, cấu hình và bảng ánh xạ nhãn.
- report_dir: lưu lịch sử và báo cáo huấn luyện.

Chương trình kiểm tra sự tồn tại của các thư mục để tránh
ghi đè kết quả của những lần huấn luyện trước.

#### Xác định các Head cần huấn luyện

```python
if config.head_name == "all":
    heads = ["intent", "tag", "time"]
elif config.head_name in ["intent", "tag", "time"]:
    heads = [config.head_name]
else:
    raise ValueError("Head không hợp lệ")
```

Chương trình hỗ trợ huấn luyện một Head riêng lẻ hoặc
lần lượt cả ba Head.

#### Chuẩn bị dữ liệu

```python
train_loader = prepare_data(
    config=config,
    split="train"
)
```

Chuẩn bị Training Dataset và DataLoader để cung cấp các batch
dữ liệu trong quá trình huấn luyện.

#### Khởi tạo mô hình

```python
model = create_model(
    config=config,
    device=device
)
```

Mô hình được khởi tạo một lần và sử dụng trong quá trình
huấn luyện lần lượt các Head.

#### Tạo thư mục và lưu thông tin cấu hình

| File | Nội dung |
|---|---|
| config.json | Các tham số được sử dụng trong lần huấn luyện |
| label_maps.json | Bảng ánh xạ giữa nhãn và giá trị số nguyên |

### B3. Thực hiện huấn luyện lần lượt từng Head

```python
for head_name in heads:
    head_history = train_head(
        model=model,
        train_loader=train_loader,
        head_name=head_name,
        config=config,
        device=device
    )

    history.extend(head_history)
```

Hàm train_head() được định nghĩa trong module trainer.py,
chịu trách nhiệm thực hiện quá trình huấn luyện một Head
qua nhiều epoch.

Chương trình huấn luyện lần lượt từng Head, thay vì huấn luyện
đồng thời cả ba Head bằng Multi-task Loss.

### B4. Lưu lịch sử huấn luyện

```python
with open(history_path, "w", encoding="utf-8") as file:
    json.dump(
        history,
        file,
        ensure_ascii=False,
        indent=4
    )
```

Sau khi huấn luyện xong mỗi Head, lịch sử huấn luyện của Head
đó được bổ sung vào danh sách history và lưu vào file
train_history.json.

File được cập nhật ngay sau khi hoàn thành mỗi Head, thay vì
chờ toàn bộ quá trình huấn luyện kết thúc.

Nhờ đó, nếu chương trình bị gián đoạn trong quá trình huấn luyện
Head tiếp theo, lịch sử của những Head đã hoàn thành vẫn được
lưu giữ.


## 3. Chi tiết module trainer.py

Module trainer.py trực tiếp triển khai các thuật toán huấn luyện
mô hình.

Chương trình được tổ chức thành bốn hàm chính:

| Hàm | Chức năng |
|---|---|
| configure_head() | Cấu hình Head cần huấn luyện và đóng băng các thành phần còn lại |
| compute_loss() | Tính hàm mất mát của Head đang được huấn luyện |
| train_one_epoch() | Thực hiện huấn luyện trên tập Train trong một epoch |
| train_head() | Quản lý quá trình huấn luyện một Head qua nhiều epoch |

### 3.1. Cấu hình Head cần huấn luyện (configure_head)

```python
head = get_head(model, head_name)

model.requires_grad_(False)

model.zero_grad(set_to_none=True)

head.requires_grad_(True)

return head
```

Quá trình cấu hình gồm:

1. Xác định Head cần huấn luyện.
2. Đóng băng toàn bộ tham số của mô hình.
3. Xóa gradient còn tồn tại từ quá trình huấn luyện trước.
4. Cho phép tính gradient đối với Head được lựa chọn.

Nhờ đó, chỉ các tham số của Head đang được huấn luyện
mới được cập nhật.

### 3.2. Tính hàm mất mát (compute_loss)

Các nhiệm vụ của ba Head được xây dựng dưới dạng bài toán
phân loại nhiều lớp. Vì vậy, đồ án sử dụng hàm mất mát
Cross-Entropy do PyTorch cung cấp.

```python
criterion = nn.CrossEntropyLoss(ignore_index=-100)
```

Công thức Cross-Entropy Loss:

$$
L=-\frac{1}{N}\sum_{i=1}^{N}
\log\left(
\frac{e^{z_{i,y_i}}}
{\sum_{j=1}^{C}e^{z_{i,j}}}
\right)
$$

Trong đó:

- $N$: số lượng nhãn hợp lệ.
- $C$: số lượng lớp cần phân loại.
- $z_{i,j}$: logit của lớp $j$ tại vị trí $i$.
- $y_i$: nhãn thực tế tại vị trí $i$.

Tham số ignore_index=-100 được sử dụng để bỏ qua những vị trí
không tham gia huấn luyện, chẳng hạn padding token, special token
hoặc các subword đã được gán nhãn -100 trong quá trình tiền xử lý.

#### a. Nguyên lý tính Cross-Entropy Loss

Đầu ra của mỗi Head là các logits, biểu diễn điểm số dự đoán
của mô hình đối với từng lớp.

Ví dụ, Tag Head thực hiện phân loại token "đèn" với ba nhãn:

| ID | Nhãn | Logit |
|---:|---|---:|
| 0 | O | 1.0 |
| 1 | B-TAG | 3.0 |
| 2 | I-TAG | 2.0 |

Nhãn thực tế của token là B-TAG, tương ứng ID = 1.

Các logits được chuyển thành xác suất thông qua Softmax:

$$
p_i=\frac{e^{z_i}}{\sum_{j=1}^{C}e^{z_j}}
$$

Kết quả:

| Nhãn | Xác suất |
|---|---:|
| O | 0.0900 |
| B-TAG | 0.6652 |
| I-TAG | 0.2447 |

Cross-Entropy Loss được tính bằng logarit tự nhiên âm
của xác suất dự đoán cho nhãn thực tế:

$$
L=-\ln(p_{correct})
$$

Trong ví dụ trên:

$$
L=-\ln(0.6652)\approx 0.4076
$$

Mô hình càng dự đoán xác suất cao cho nhãn đúng thì Loss
càng nhỏ và ngược lại.

Trong chương trình, CrossEntropyLoss của PyTorch thực hiện
các phép tính tương đương với LogSoftmax và Negative Log
Likelihood Loss. Do đó, không cần thực hiện Softmax riêng biệt.

#### b. Lựa chọn logits và labels

Mô hình trả về kết quả dự đoán của cả ba Head. Tuy nhiên,
chương trình chỉ sử dụng logits và labels tương ứng với
Head đang được huấn luyện.

| Head | Logits | Labels |
|---|---|---|
| Intent | intent_logits | intent_label |
| Tag | tag_logits | tag_labels |
| Time | time_logits | time_labels |

#### c. Điều chỉnh kích thước Tensor

Intent Head thực hiện phân loại trên toàn bộ câu, trong khi
Tag Head và Time Head thực hiện phân loại trên từng token.

Vì vậy, kích thước Tensor đầu ra của các Head khác nhau.

Quy ước:

- B: Batch size.
- L: Sequence length.
- C: Số lượng lớp của Head tương ứng.

| Head | Logits shape | Labels shape |
|---|---|---|
| Intent | [B, C] | [B] |
| Tag | [B, L, C] | [B, L] |
| Time | [B, L, C] | [B, L] |

Để phù hợp với định dạng đầu vào của CrossEntropyLoss,
chương trình thực hiện reshape đối với Tag và Time Head.

```python
if head_name != "intent":
    num_classes = logits.size(-1)
    logits = logits.reshape(-1, num_classes)
    labels = labels.reshape(-1)
```

Sau khi reshape:

- Logits: [B, L, C] -> [B * L, C].
- Labels: [B, L] -> [B * L].

Ví dụ, một batch gồm 2 câu, mỗi câu có 4 token và mỗi token
được phân loại thành 3 nhãn.

Khi đó:

- Logits: [2, 4, 3] -> [8, 3].
- Labels: [2, 4] -> [8].

Thao tác này đưa toàn bộ token trong batch thành một danh sách,
mỗi token tương ứng với một bộ logits và một nhãn thực tế.

Việc reshape chỉ thay đổi cách tổ chức dữ liệu, không làm thay đổi
giá trị logits, nhãn hoặc ngữ cảnh đã được Encoder xử lý.

#### d. Kiểm tra và tính Loss

```python
valid_count = (labels != -100).sum().item()

if valid_count == 0:
    return None, 0

loss = criterion(logits, labels)

return loss, valid_count
```

Chương trình đếm số lượng nhãn hợp lệ trong batch.

Nếu batch không chứa nhãn hợp lệ, chương trình bỏ qua batch
đó để tránh phát sinh Loss không xác định.

Loss của batch được tính bằng trung bình Loss của toàn bộ
nhãn hợp lệ.

Ví dụ:

| Token | Nhãn thực tế | Loss |
|---|---|---:|
| Bật | O | 0.1 |
| đèn | B-TAG | 0.4 |
| phòng_khách | B-TAG | 0.2 |
| đi | O | 0.1 |

Loss trung bình:

$$
L_{batch}=\frac{0.1+0.4+0.2+0.1}{4}=0.2
$$

Hàm trả về hai giá trị là Loss trung bình của batch và số lượng
nhãn hợp lệ, phục vụ việc thống kê Loss của toàn bộ epoch.


### 3.3. Bộ tối ưu AdamW

Mỗi Head được khởi tạo một Optimizer riêng:

```python
optimizer = torch.optim.AdamW(
    head.parameters(),
    lr=config.learning_rate,
    weight_decay=config.weight_decay
)
```

AdamW là thuật toán tối ưu phát triển từ Adam, trong đó việc
suy giảm trọng số (Weight Decay) được tách biệt khỏi cơ chế
cập nhật gradient thích nghi.

Hai tham số chính:

- learning_rate: kiểm soát tốc độ cập nhật trọng số.
- weight_decay: điều chỉnh mức suy giảm trọng số,
  góp phần hạn chế overfitting.

Do Optimizer chỉ tiếp nhận head.parameters() nên quá trình
cập nhật trọng số được giới hạn trong Head đang huấn luyện.


### 3.4. Huấn luyện trong một Epoch (train_one_epoch)

Huấn luyện một epoch tương ứng với một lần duyệt toàn bộ dữ liệu
được cung cấp bởi Training DataLoader.

Quá trình huấn luyện được thực hiện lần lượt trên từng batch.

| Bước | Phương thức | Chức năng |
|---:|---|---|
| 1 | model.train() | Chuyển mô hình sang chế độ huấn luyện |
| 2 | tensor.to(device) | Chuyển dữ liệu sang CPU hoặc GPU |
| 3 | optimizer.zero_grad() | Xóa gradient từ batch trước |
| 4 | model(...) | Thực hiện Forward Pass |
| 5 | compute_loss() | Tính Loss của Head được chọn |
| 6 | torch.isfinite() | Kiểm tra Loss không phải NaN hoặc Infinity |
| 7 | loss.backward() | Thực hiện Backpropagation, tính gradient |
| 8 | optimizer.step() | Cập nhật trọng số của Head |
| 9 | Thống kê Loss | Ghi nhận Loss và số nhãn hợp lệ |

Các bước từ 2 đến 9 được lặp lại cho mỗi batch.

Ba thao tác chính trong quá trình huấn luyện:

```python
loss, valid_count = compute_loss(
    outputs=outputs,
    batch=batch,
    head_name=head_name,
    criterion=criterion
)

loss.backward()

optimizer.step()
```

Trong đó:

- compute_loss(): xác định mức độ sai lệch giữa dự đoán
  và nhãn thực tế.
- loss.backward(): tính gradient của Loss đối với các tham số
  đang được huấn luyện.
- optimizer.step(): cập nhật trọng số dựa trên gradient
  và thuật toán AdamW.

#### Tính Loss trung bình của Epoch

Số lượng nhãn hợp lệ giữa các batch có thể khác nhau,
đặc biệt đối với Tag Head và Time Head.

Vì vậy, chương trình không tính trung bình cộng trực tiếp
Loss của các batch mà tính trung bình theo số lượng nhãn hợp lệ.

```python
total_loss += loss.item() * valid_count
total_valid_count += valid_count

average_loss = total_loss / total_valid_count
```

Công thức:

$$
L_{epoch}=
\frac{\sum_{i=1}^{M}L_iN_i}
{\sum_{i=1}^{M}N_i}
$$

Trong đó:

- M: số lượng batch được sử dụng.
- L_i: Loss trung bình của batch thứ i.
- N_i: số lượng nhãn hợp lệ của batch thứ i.

Ví dụ:

| Batch | Số nhãn hợp lệ | Loss trung bình | Tổng Loss |
|---|---:|---:|---:|
| Batch 1 | 100 | 0.2 | 20 |
| Batch 2 | 50 | 0.5 | 25 |
| Batch 3 | 10 | 0.8 | 8 |
| Tổng | 160 | | 53 |

Loss trung bình của Epoch:

$$
L_{epoch}=\frac{53}{160}=0.33125
$$

Phương pháp này phản ánh Loss trung bình trên từng nhãn hợp lệ
trong quá trình huấn luyện của epoch.

Do trọng số được cập nhật sau mỗi batch nên Training Loss
của epoch không phải Loss được tính tại một bộ trọng số cố định.


### 3.5. Huấn luyện một Head qua nhiều Epoch (train_head)

Hàm train_head() quản lý toàn bộ quá trình huấn luyện
một Head qua nhiều epoch.

Quy trình thực hiện gồm:

1. Cấu hình Head cần huấn luyện bằng configure_head().
2. Khởi tạo hàm mất mát CrossEntropyLoss.
3. Khởi tạo bộ tối ưu AdamW riêng cho Head.
4. Xác định thư mục lưu checkpoint.
5. Đếm số lượng tham số cần huấn luyện.
6. Thực hiện vòng lặp huấn luyện qua từng epoch.
7. Lưu checkpoint và ghi lại lịch sử sau mỗi epoch.
8. Trả về lịch sử huấn luyện cho chương trình train.py.

#### a. Khởi tạo các thành phần huấn luyện

```python
head = configure_head(model, head_name)

criterion = nn.CrossEntropyLoss(ignore_index=-100)

optimizer = torch.optim.AdamW(
    head.parameters(),
    lr=config.learning_rate,
    weight_decay=config.weight_decay
)
```

Optimizer được khởi tạo một lần cho mỗi Head và được sử dụng
trong toàn bộ các epoch của Head đó.

#### b. Thực hiện huấn luyện qua từng Epoch

```python
for epoch in range(1, config.epochs + 1):

    train_loss = train_one_epoch(
        model=model,
        train_loader=train_loader,
        head_name=head_name,
        optimizer=optimizer,
        criterion=criterion,
        device=device
    )
```

Trong mỗi epoch, hàm train_one_epoch() thực hiện huấn luyện
trên toàn bộ các batch của tập Train và trả về Loss trung bình.

#### c. Lưu Checkpoint

```python
checkpoint_path = checkpoint_dir / f"epoch_{epoch:03d}.pt"

save_checkpoint(
    head=head,
    file_path=checkpoint_path
)
```

Sau mỗi epoch, chương trình chỉ lưu trọng số của Head đang
được huấn luyện thay vì lưu toàn bộ mô hình PhoBERT.

Việc này giúp giảm dung lượng lưu trữ do trọng số của
Encoder không thay đổi.

Ví dụ, cấu trúc checkpoint khi huấn luyện ba Head qua 3 epoch:

```text
checkpoints/
└── run_001/
    ├── config.json
    ├── label_maps.json
    ├── intent/
    │   ├── epoch_001.pt
    │   ├── epoch_002.pt
    │   └── epoch_003.pt
    ├── tag/
    │   ├── epoch_001.pt
    │   ├── epoch_002.pt
    │   └── epoch_003.pt
    └── time/
        ├── epoch_001.pt
        ├── epoch_002.pt
        └── epoch_003.pt
```

#### d. Ghi lại lịch sử huấn luyện

```python
epoch_result = {
    "head_name": head_name,
    "epoch": epoch,
    "train_loss": train_loss,
    "checkpoint_path": str(checkpoint_path)
}

history.append(epoch_result)
```

Thông tin được lưu sau mỗi epoch gồm:

| Trường dữ liệu | Ý nghĩa |
|---|---|
| head_name | Tên Head đang huấn luyện |
| epoch | Epoch hiện tại |
| train_loss | Loss trung bình của epoch |
| checkpoint_path | Đường dẫn tới checkpoint |

Sau khi hoàn thành toàn bộ epoch, hàm trả về danh sách history
cho chương trình train.py để lưu vào file train_history.json.

Chương trình chưa thực hiện Validation hoặc Early Stopping
trong giai đoạn này. Toàn bộ checkpoint được lưu lại để đánh giá
trong giai đoạn tiếp theo.


### 3.6. Kiểm thử module Trainer

Trước khi tiến hành huấn luyện trên toàn bộ Dataset,
module trainer.py xây dựng một chương trình kiểm thử nhỏ
với cấu hình:

| Tham số | Giá trị |
|---|---:|
| Số mẫu dữ liệu | 16 |
| Batch size | 8 |
| Số batch mỗi epoch | 2 |
| Số epoch mỗi Head | 2 |

Các nội dung kiểm thử:

| Nội dung | Kết quả mong đợi |
|---|---|
| Training History | Đủ số epoch, Loss hợp lệ |
| Selected Head | Trọng số thay đổi sau huấn luyện |
| Other Heads | Trọng số không thay đổi và không có gradient |
| Encoder | Không tính gradient, không ở training mode |
| Checkpoint Count | Số checkpoint bằng số epoch |
| Checkpoint Restoration | Trọng số sau khi nạp lại trùng với trọng số đã lưu |

Chương trình sử dụng thư mục tạm thời TemporaryDirectory
để lưu checkpoint trong quá trình kiểm thử, tránh ảnh hưởng
đến kết quả huấn luyện thực tế.


## 4. Module đánh giá mô hình (evaluator.py)

Module evaluator.py chịu trách nhiệm thực hiện quá trình đánh giá
mô hình và tính toán các chỉ số đánh giá cho từng Head.

Module này được thiết kế để sử dụng chung cho chương trình
validate.py và test.py, nhằm đảm bảo các checkpoint và mô hình
cuối cùng được đánh giá theo cùng một phương pháp.

### 4.1. Quy trình đánh giá

1. Chuyển mô hình sang chế độ đánh giá bằng model.eval().
2. Vô hiệu hóa việc tính gradient.
3. Lần lượt lấy từng batch từ DataLoader.
4. Thực hiện Forward Pass.
5. Chuyển logits thành nhãn dự đoán.
6. Loại bỏ các vị trí có nhãn -100.
7. So sánh kết quả dự đoán với nhãn thực tế.
8. Tính toán các chỉ số đánh giá.

Trong quá trình đánh giá, trọng số của mô hình không được cập nhật.

### 4.2. Đánh giá Intent Head

Intent Head thực hiện bài toán phân loại ý định trên toàn bộ câu.

Các chỉ số được sử dụng bao gồm:

- Accuracy.
- Precision.
- Recall.
- Macro F1.

#### a. Accuracy

Accuracy là tỷ lệ số câu được phân loại đúng trên tổng số
câu được đánh giá.

$$
Accuracy=\frac{N_{correct}}{N_{total}}
$$

#### b. Precision

Precision thể hiện tỷ lệ dự đoán đúng trong số những đối tượng
được mô hình dự đoán thuộc một lớp.

$$
Precision=\frac{TP}{TP+FP}
$$

#### c. Recall

Recall thể hiện tỷ lệ đối tượng thuộc một lớp được mô hình
nhận diện chính xác.

$$
Recall=\frac{TP}{TP+FN}
$$

#### d. F1-score

F1-score là trung bình điều hòa giữa Precision và Recall.

$$
F1=\frac{2\times Precision\times Recall}
{Precision+Recall}
$$

Trong đó:

- TP: số trường hợp được dự đoán đúng thuộc lớp đang xét.
- FP: số trường hợp bị dự đoán nhầm vào lớp đang xét.
- FN: số trường hợp thuộc lớp đang xét nhưng không được nhận diện.

Macro F1 được tính bằng trung bình cộng F1-score của tất cả
các lớp Intent.

$$
MacroF1=\frac{1}{C}\sum_{i=1}^{C}F1_i
$$

Macro F1 giúp đánh giá khả năng phân loại của mô hình trên
từng lớp mà không để các lớp có nhiều mẫu chi phối kết quả.


### 4.3. Đánh giá Tag Head và Time Head

Tag Head và Time Head thực hiện bài toán phân loại token.

Tuy nhiên, mục tiêu cuối cùng của hệ thống là trích xuất chính xác
các thực thể hoàn chỉnh thay vì chỉ dự đoán đúng nhãn của từng token.

Vì vậy, dự án sử dụng các chỉ số đánh giá ở mức thực thể
(Entity-level Evaluation).

Quy trình đánh giá gồm:

1. Chuyển logits thành chuỗi nhãn dự đoán.
2. Loại bỏ những vị trí có nhãn -100.
3. Khôi phục các thực thể từ chuỗi nhãn BIO.
4. So sánh các thực thể dự đoán với thực thể thực tế.
5. Tính Entity-level Precision, Recall và F1-score.

Ví dụ, câu lệnh:

"Bật đèn phòng khách sau 10 phút"

Các thực thể thực tế của Tag Head:

```text
["đèn", "phòng khách"]
```

Kết quả dự đoán:

```text
["đèn", "phòng"]
```

Trong trường hợp này, thực thể "đèn" được dự đoán đúng.
Thực thể "phòng" không được tính là dự đoán đúng vì không
khớp hoàn toàn với thực thể "phòng khách".

Khi đánh giá theo phương pháp khớp chính xác thực thể,
một thực thể chỉ được tính là đúng khi khớp vị trí bắt đầu,
vị trí kết thúc và loại thực thể.

Các chỉ số được tính như sau:

$$
Precision_{entity}=
\frac{N_{correct}}{N_{predicted}}
$$

$$
Recall_{entity}=
\frac{N_{correct}}{N_{groundtruth}}
$$

$$
F1_{entity}=
\frac{2\times Precision_{entity}\times Recall_{entity}}
{Precision_{entity}+Recall_{entity}}
$$

Phương pháp này phù hợp với mục tiêu của hệ thống là trích xuất
chính xác các Tag mô tả thiết bị và các thực thể thời gian.


## 5. Chương trình kiểm định (validate.py)

Chương trình validate.py chịu trách nhiệm đánh giá các checkpoint
được tạo ra trong một lần huấn luyện.

Thay vì chỉ sử dụng checkpoint tại epoch cuối cùng,
chương trình đánh giá các checkpoint trên tập Validation
để xác định checkpoint phù hợp nhất của từng Head.

### 5.1. Quy trình kiểm định

1. Đọc config.json và label_maps.json của lần huấn luyện.
2. Chuẩn bị Validation Dataset và DataLoader.
3. Khởi tạo mô hình tương ứng với cấu hình.
4. Tìm danh sách checkpoint của từng Head.
5. Lần lượt nạp trọng số của từng checkpoint.
6. Sử dụng evaluator.py để đánh giá checkpoint.
7. So sánh các chỉ số đánh giá.
8. Lựa chọn checkpoint tốt nhất của từng Head.
9. Lưu kết quả kiểm định.

### 5.2. Tiêu chí lựa chọn Checkpoint

Các tiêu chí lựa chọn được định hướng như sau:

| Head | Tiêu chí chính |
|---|---|
| Intent | Macro F1 |
| Tag | Entity-level F1 |
| Time | Entity-level F1 |

Ví dụ minh họa kết quả Validation của Intent Head:

| Epoch | Accuracy | Macro F1 |
|---:|---:|---:|
| 1 | 0.89 | 0.87 |
| 2 | 0.94 | 0.93 |
| 3 | 0.97 | 0.96 |
| 4 | 0.96 | 0.95 |
| 5 | 0.95 | 0.94 |

Trong ví dụ trên, checkpoint tại epoch 3 được lựa chọn
do có Macro F1 cao nhất.

Việc lựa chọn checkpoint dựa trên Validation thay vì Training Loss
giúp hạn chế việc lựa chọn mô hình đã bị overfitting.

### 5.3. Lưu kết quả kiểm định

Kết quả được lưu trong thư mục báo cáo của mỗi lần huấn luyện.

```text
reports/
└── run_001/
    ├── train_history.json
    ├── validation_results.json
    └── best_checkpoints.json
```

| File | Nội dung |
|---|---|
| train_history.json | Lịch sử huấn luyện |
| validation_results.json | Kết quả đánh giá các checkpoint |
| best_checkpoints.json | Thông tin checkpoint tốt nhất của từng Head |


## 6. Chương trình so sánh các lần huấn luyện (compare_runs.py)

Sau khi hoàn thành quá trình huấn luyện và kiểm định của 6 run,
chương trình compare_runs.py tổng hợp và so sánh các kết quả
Validation.

Do Encoder được giữ nguyên trong quá trình huấn luyện nên
dự án không bắt buộc lựa chọn toàn bộ mô hình từ một run
mà có thể lựa chọn Head tốt nhất từ những run khác nhau.

### 6.1. Quy trình thực hiện

1. Đọc kết quả kiểm định của các run.
2. Thu thập thông tin checkpoint tốt nhất của từng Head.
3. So sánh kết quả Intent Head giữa các run.
4. So sánh kết quả Tag Head giữa các run.
5. So sánh kết quả Time Head giữa các run.
6. Kiểm tra sự tương thích giữa các checkpoint được lựa chọn.
7. Sao chép ba bộ trọng số tốt nhất vào thư mục final_model.
8. Lưu thông tin về nguồn gốc các checkpoint được lựa chọn.

### 6.2. Ví dụ so sánh các Run

Bảng dưới đây là số liệu minh họa, không phải kết quả thực nghiệm.

| Run | Intent Macro F1 | Tag Entity F1 | Time Entity F1 |
|---|---:|---:|---:|
| run_001 | 0.94 | 0.90 | 0.88 |
| run_002 | **0.98** | 0.91 | 0.90 |
| run_003 | 0.96 | **0.97** | 0.92 |
| run_004 | 0.95 | 0.93 | **0.96** |
| run_005 | 0.96 | 0.94 | 0.93 |
| run_006 | 0.97 | 0.95 | 0.94 |

Kết quả lựa chọn:

- Intent Head: run_002.
- Tag Head: run_003.
- Time Head: run_004.

### 6.3. Lưu mô hình cuối cùng

```text
result/
├── final_model/
│   ├── config.json
│   ├── label_maps.json
│   ├── intent.pt
│   ├── tag.pt
│   └── time.pt
└── reports/
    └── reports/
        └── final_model/
            └── selected_heads.json
```

File selected_heads.json lưu thông tin về các Head được lựa chọn,
phục vụ việc truy xuất nguồn gốc và đối chiếu kết quả thực nghiệm.

Mô hình cuối cùng sẽ sử dụng PhoBERT-base-v2 Encoder cùng với
ba bộ trọng số đã được lựa chọn.


## 7. Chương trình kiểm thử mô hình cuối cùng (test.py)

Chương trình test.py chịu trách nhiệm đánh giá mô hình cuối cùng
trên tập Test độc lập.

Khác với chương trình validate.py, chương trình test.py không
thực hiện lựa chọn checkpoint hoặc điều chỉnh trọng số.

### 7.1. Quy trình kiểm thử

1. Đọc config.json và label_maps.json từ thư mục final_model.
2. Khởi tạo mô hình PhoBERT-base-v2.
3. Nạp trọng số Intent Head từ intent.pt.
4. Nạp trọng số Tag Head từ tag.pt.
5. Nạp trọng số Time Head từ time.pt.
6. Chuẩn bị Test Dataset và DataLoader.
7. Sử dụng evaluator.py để đánh giá mô hình.
8. Lưu kết quả kiểm thử vào file test_results.json.

### 7.2. Các chỉ số đánh giá

| Head | Chỉ số đánh giá |
|---|---|
| Intent | Accuracy, Precision, Recall, Macro F1 |
| Tag | Entity-level Precision, Recall, F1 |
| Time | Entity-level Precision, Recall, F1 |

Ngoài các chỉ số đánh giá riêng lẻ của từng Head, mô hình
có thể được đánh giá thêm thông qua chỉ số Joint Exact Match.

Chỉ số này thể hiện tỷ lệ câu lệnh mà mô hình dự đoán đúng
đồng thời Intent, toàn bộ Tag và toàn bộ thực thể thời gian.

$$
JointExactMatch=
\frac{N_{all\_correct}}{N_{total}}
$$

Chỉ số này có ý nghĩa đối với hệ thống điều khiển thiết bị
vì việc xử lý chính xác một câu lệnh phụ thuộc vào kết quả
của cả ba nhiệm vụ.

### 7.3. Lưu kết quả kiểm thử

```text
result/
└── reports/
    └── reports/
        └── final_model/
            ├── selected_heads.json
            └── test_results.json
```

Kết quả kiểm thử được sử dụng để đánh giá khả năng tổng quát hóa
của mô hình trước khi triển khai Inference trên NLP Server.


## 8. Tổng quan quy trình Training Pipeline

```mermaid
flowchart TD
    A[Model và Dataset] --> B[train.py]
    B --> C[trainer.py]
    C --> D[Huấn luyện lần lượt từng Head]
    D --> E[Lưu Checkpoint sau mỗi Epoch]
    E --> F[validate.py]
    F --> G[evaluator.py]
    G --> H[Lựa chọn Checkpoint trong mỗi Run]
    H --> I[compare_runs.py]
    I --> J[So sánh 6 Run]
    J --> K1[Best Intent Head]
    J --> K2[Best Tag Head]
    J --> K3[Best Time Head]
    K1 --> L[Final Model]
    K2 --> L
    K3 --> L
    L --> M[test.py]
    M --> N[Đánh giá trên tập Test]
    N --> O[test_results.json]
    O --> P[Triển khai Inference]
```

Như vậy, quy trình huấn luyện được tổ chức thành các chương trình
riêng biệt, giúp việc huấn luyện, kiểm định, so sánh và kiểm thử
mô hình được thực hiện độc lập.

Việc lưu checkpoint riêng cho từng Head kết hợp với chiến lược
Head-only Training cho phép lựa chọn các bộ trọng số phù hợp
từ nhiều lần thực nghiệm mà không cần huấn luyện lại Encoder.