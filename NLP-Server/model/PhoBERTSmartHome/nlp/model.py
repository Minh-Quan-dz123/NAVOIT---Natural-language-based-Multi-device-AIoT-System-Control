# 1 IMPORT THƯ VIỆN

# torch.nn là module của PyTorch, cung cấp những thành phần dùng để xây dựng
# mạng neural ví dụ như: 

# Thành phần	            Chức năng
# nn.Module	            Lớp cơ sở để định nghĩa mô hình hoặc tầng neural
# nn.Linear	            Tầng biến đổi tuyến tính
# nn.Dropout	        Tắt ngẫu nhiên một phần tử kích hoạt khi training
# nn.CrossEntropyLoss	Hàm loss thường dùng cho phân loại
# nn.Embedding	        Ánh xạ ID thành vector embedding

# AutoModel thuộc thư viện Hugging Face Transformers
# nó cho phép tự động tải kiến trúc mô hình phù hợp với cấu hình pretrained

import torch.nn as nn
from transformers import AutoModel


# 2. KHAI BÁO LỚP SmartHomePhoBERT
class SmartHomePhoBERT(nn.Module):

    # Hàm khởi tạo
    def __init__(
        self,
        num_intents: int = 6,
        num_tag_labels: int = 3,
        num_time_labels: int = 9,
        model_name: str = "vinai/phobert-base-v2",
        freeze_encoder: bool = True
    ):
        super().__init__()

        # 2.1. Tải PhoBERT Encoder v2 đã Pre-train
        self.encoder = AutoModel.from_pretrained(model_name, add_pooling_layer=False)
        # Nó tải cả kiến trúc và trọng số pretrained vào RAM
        # add_pooling_layer=False là gì?
            # Trong các mô hình kiểu BERT/RoBERTa, pooling layer tùy chọn có thể lấy 
            # vector của token đầu tiên rồi thực hiện thêm phép biến đổi, chẳng hạn Linear kết hợp Tanh.

        # 2.2. lấy Hidden_size
        # self.encoder.config chứa những thông số cấu hình của pretrained model.
        # .hidden_size có thể trả về hidden_size = 768
        hidden_size = self.encoder.config.hidden_size

        # 2.3. Tạo Dropout
        self.dropout = nn.Dropout(0.1)

        # 3. TẠO BA CLASSIFICATION HEAD
        # Intent Head, Tags Head và Schedule Head
        self.intent_head = nn.Linear(hidden_size, num_intents)
        self.tag_head =nn.Linear(hidden_size, num_tag_labels)
        self.time_head = nn.Linear(hidden_size, num_time_labels)

        # 7. Đóng băng Encoder nếu được yêu cầu.
        self.freeze_encoder = freeze_encoder

        if self.freeze_encoder:
            self.encoder.requires_grad_(False)
            self.encoder.eval()
            # self.encoder: Mô hình PhoBERT Encoder đã pretrained.
            # requires_grad_(): Phương thức của PyTorch dùng để thay đổi 
            # thuộc tính requires_grad của các tham số trong module.
            # False: Không yêu cầu tính gradient cho các tham số đó.


    # 4. Custom phương thức train của lớp cha
    def train(self, mode: bool = True):
        super().train(mode) # Nếu mode=True, toàn bộ mô hình sẽ được chuyển sang training mode trước.

        # giữ Encoder ở eval mode khi bị đóng băng
        if self.freeze_encoder:
            self.encoder.eval()

        return self

    
    # 5. HÀM FORWARD
    def forward(self, input_ids, attention_mask):
        # 5.1. cho input đi qua PhoBERT Encoder
        outputs = self.encoder(input_ids = input_ids, attention_mask = attention_mask)

        hidden_states = outputs.last_hidden_state
        # outputs là object chứa kết quả do Encoder trả về. 
        # last_hidden_state là tensor chứa các vector tại tầng Transformer cuối cùng.
        # tóm lại nó có dạng  [batch_size, seq_len, hidden_size]

        # NHÁNH 1. Biểu diễn token đầu cho Intent Head.
        cls_vector = hidden_states[:, 0, :] 
        # ":" đầu tiên	Lấy tất cả các câu trong batch
	    # Chỉ lấy token ở vị trí 0 của mỗi câu
        # ":" cuối cùng	Lấy toàn bộ 768 giá trị trong vector

        # cho đi qua Intent Head
        intent_logits = self.intent_head(self.dropout(cls_vector))

        # NHÁNH 2. Dự đoán Tags Theo từng token
        tag_logits = self.tag_head(self.dropout(hidden_states))

        # NHÁNH 3. Dự đoán Schedule theo từng token
        time_logits = self.time_head(self.dropout(hidden_states))

        # cuối cùng trả về output của cả 3 head
        return {
            "intent_logits": intent_logits,
            "tag_logits": tag_logits,
            "time_logits": time_logits
        }



# Test Forward Pass
if __name__ == "__main__":
    import torch

    # B1. Khởi tạo mô hình
    model = SmartHomePhoBERT(
        num_intents=6,
        num_tag_labels=3,
        num_time_labels=9,
        freeze_encoder=True
    )

    # B2. Dữ liệu 2 câu đã kiểm thử ở DataLoader
    input_ids = torch.tensor([
        [0, 24583, 1690, 292, 336, 2, 1, 1, 1],
        [0, 24583, 1690, 292, 336, 12, 504, 436, 2]
    ])

    attention_mask = torch.tensor([
        [1, 1, 1, 1, 1, 1, 0, 0, 0],
        [1, 1, 1, 1, 1, 1, 1, 1, 1]
    ])

    # B3. Chuyển sang chế độ đánh giá
    model.eval()

    # B4. Chạy Forward Pass, không tính gradient
    with torch.no_grad():
        outputs = model(input_ids, attention_mask)

    # B5. In kết quả
    for name, tensor in outputs.items():
        print(name, tensor.shape)

    # B6. Kiểm tra shape
    assert outputs["intent_logits"].shape == (2, 6)
    assert outputs["tag_logits"].shape == (2, 9, 3)
    assert outputs["time_logits"].shape == (2, 9, 9)

    print("\nPASS: Forward Pass thành công!")


# 6. KIỂM THỬ MODEL
if __name__ == "__main__":

    import torch

    # B1. Khởi tạo mô hình
    model = SmartHomePhoBERT(
        num_intents=6,
        num_tag_labels=3,
        num_time_labels=9,
        freeze_encoder=True
    )

    # B2. Dữ liệu đầu vào
    input_ids = torch.tensor([
        [0, 24583, 1690, 292, 336, 2, 1, 1, 1],
        [0, 24583, 1690, 292, 336, 12, 504, 436, 2]
    ])

    attention_mask = torch.tensor([
        [1, 1, 1, 1, 1, 1, 0, 0, 0],
        [1, 1, 1, 1, 1, 1, 1, 1, 1]
    ])

    # B3. Kiểm tra đóng băng Encoder
    print("\n===== FREEZE ENCODER TEST =====")

    assert all(
        not param.requires_grad
        for param in model.encoder.parameters()
    )

    print("Encoder frozen: PASS")

    # B4. Kiểm tra training mode
    print("\n===== TRAINING MODE TEST =====")

    model.train()

    assert model.training

    assert not model.encoder.training

    assert model.dropout.training

    assert model.intent_head.training
    assert model.tag_head.training
    assert model.time_head.training

    print("Encoder eval mode: PASS")
    print("Head training mode: PASS")
    print("Dropout training mode: PASS")

    # B5. Kiểm tra Forward
    print("\n===== FORWARD TEST =====")

    model.eval()

    with torch.no_grad():

        outputs = model(
            input_ids,
            attention_mask
        )

    for name, tensor in outputs.items():

        print(name, tensor.shape)

        # Kiểm tra không có NaN hoặc Infinity
        assert torch.isfinite(tensor).all()

    assert outputs["intent_logits"].shape == (2, 6)
    assert outputs["tag_logits"].shape == (2, 9, 3)
    assert outputs["time_logits"].shape == (2, 9, 9)

    print("Forward: PASS")

    # B6. Tạo nhãn giả lập để kiểm thử Backward
    intent_labels = torch.tensor([0, 0])

    tag_labels = torch.tensor([
        [-100, 0, 1, 1, 2, -100, -100, -100, -100],
        [-100, 0, 1, 1, 2, 0, 0, 0, -100]
    ])

    time_labels = torch.tensor([
        [-100, 0, 0, 0, 0, -100, -100, -100, -100],
        [-100, 0, 0, 0, 0, 0, 1, 2, -100]
    ])

    test_cases = [
        ("intent", intent_labels),
        ("tag", tag_labels),
        ("time", time_labels)
    ]

    heads = {
        "intent": model.intent_head,
        "tag": model.tag_head,
        "time": model.time_head
    }

    criterion = nn.CrossEntropyLoss(
        ignore_index=-100
    )

    # B7. Kiểm thử training riêng từng Head
    for head_name, labels in test_cases:

        print(f"\n===== TRAINING {head_name.upper()} HEAD TEST =====")

        # Xóa gradient từ lần kiểm thử trước
        model.zero_grad(set_to_none=True)

        # Đóng băng toàn bộ mô hình
        model.requires_grad_(False)

        # Chỉ mở khóa Head đang kiểm thử
        head = heads[head_name]

        head.requires_grad_(True)

        model.train()

        # Khởi tạo Optimizer
        optimizer = torch.optim.AdamW(
            head.parameters(),
            lr=0.001
        )

        # Sao lưu trọng số của cả 3 Head
        old_weights = {
            name: {
                key: value.detach().clone()
                for key, value in h.state_dict().items()
            }
            for name, h in heads.items()
        }

        # Forward
        outputs = model(
            input_ids,
            attention_mask
        )

        logits = outputs[f"{head_name}_logits"]

        # Tính Loss
        if head_name == "intent":

            loss = criterion(
                logits,
                labels
            )

        else:

            loss = criterion(
                logits.reshape(-1, logits.shape[-1]),
                labels.reshape(-1)
            )

        print(f"Loss: {loss.item():.6f}")

        assert torch.isfinite(loss)

        # Backward
        loss.backward()

        # Kiểm tra Encoder không có gradient
        assert all(
            param.grad is None
            for param in model.encoder.parameters()
        )

        print("Encoder gradient: NONE")

        # Kiểm tra Head đang training có gradient
        for param in head.parameters():

            assert param.grad is not None
            assert torch.isfinite(param.grad).all()

        assert any(
            torch.count_nonzero(param.grad).item() > 0
            for param in head.parameters()
        )

        print("Selected head gradient: PASS")

        # Kiểm tra các Head khác không có gradient
        for name, other_head in heads.items():

            if name != head_name:

                assert all(
                    param.grad is None
                    for param in other_head.parameters()
                )

        print("Other heads gradient: NONE")

        # Cập nhật trọng số
        optimizer.step()

        # Kiểm tra Head đang training đã thay đổi
        changed = any(
            not torch.equal(
                value,
                old_weights[head_name][key]
            )
            for key, value in head.state_dict().items()
        )

        assert changed

        print("Selected head updated: PASS")

        # Kiểm tra các Head khác không thay đổi
        for name, other_head in heads.items():

            if name != head_name:

                for key, value in other_head.state_dict().items():

                    assert torch.equal(
                        value,
                        old_weights[name][key]
                    )

        print("Other heads unchanged: PASS")

        print(f"{head_name.upper()} HEAD TEST PASSED")

    print("\n===== ALL MODEL TESTS PASSED =====")