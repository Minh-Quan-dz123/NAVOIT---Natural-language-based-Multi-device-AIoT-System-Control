from pathlib import Path
from tqdm.auto import tqdm

import torch
import torch.nn as nn

from torch.utils.data import DataLoader
from torch.optim import Optimizer

from model.PhoBERTSmartHome.nlp.model import SmartHomePhoBERT

from model.training_pipeline.scripts.training.config import TrainingConfig

from model.training_pipeline.scripts.training.utils import (
    get_head,
    save_checkpoint
)

# 1. CẤU HÌNH HEAD CẦN TRAINING
def configure_head(model: SmartHomePhoBERT, head_name: str) -> nn.Module:

    # B1. Lấy head cần training
    head = get_head(model, head_name)

    # B2. Đóng băng toàn bộ tham số của model
    model.requires_grad_(False)

    # Xóa toàn bộ gradient cũ
    model.zero_grad(set_to_none=True)

    # B3. Cho phép tính gradient của head được chọn
    head.requires_grad_(True)

    return head


# 2. TÍNH LOSS CỦA HEAD
def compute_loss(
    outputs: dict,
    batch: dict,
    head_name: str,
    criterion: nn.Module
):

    # B1. Lấy logits và labels tương ứng
    if head_name == "intent":
        logits = outputs["intent_logits"]
        labels = batch["intent_label"]

    elif head_name == "tag":
        logits = outputs["tag_logits"]
        labels = batch["tag_labels"]

    elif head_name == "time":
        logits = outputs["time_logits"]
        labels = batch["time_labels"]

    else:

        raise ValueError(f"Head không hợp lệ: {head_name}")

    # B2. Reshape nếu là bài toán phân loại token
    if head_name != "intent":
        num_classes = logits.size(-1)
        logits = logits.reshape(-1, num_classes)
        labels = labels.reshape(-1)

    # B3. Đếm số nhãn hợp lệ
    valid_count = (labels != -100).sum().item() # đếm số lượng nhãn hợp lệ, tức là những nhãn khác -100

    # B4. Bỏ qua batch không có nhãn hợp lệ
    if valid_count == 0:
        return None, 0

    # B5. Tính Loss
    loss = criterion(logits, labels)
    return loss, valid_count


# 3. TRAINING MỘT EPOC
def train_one_epoch(
    model: SmartHomePhoBERT,
    train_loader: DataLoader,
    head_name: str,
    optimizer: Optimizer,
    criterion: nn.Module,
    device: torch.device
) -> float:

    # B1. Chuyển model sang training mode
    model.train()

    # Biến thống kê Loss
    total_loss = 0.0
    total_valid_count = 0

    # B2. Lặp qua từng batch
    progress_bar = tqdm(
        train_loader,
        desc=f"Training {head_name}",
        total=len(train_loader),
        unit="batch",
        dynamic_ncols=True
    )

    for batch in progress_bar:
        # B3. Chuyển toàn bộ Tensor sang CPU/GPU
        for key in batch:
            batch[key] = batch[key].to(device)

        input_ids = batch["input_ids"]
        attention_mask = batch["attention_mask"]

        # B4. Xóa gradient cũ
        optimizer.zero_grad(set_to_none=True)

        # B5. Forward Pass
        outputs = model(
            input_ids=input_ids,
            attention_mask=attention_mask
        )

        # B6. Tính Loss của head đang training
        loss, valid_count = compute_loss(
            outputs=outputs,
            batch=batch,
            head_name=head_name,
            criterion=criterion
        )

        # Bỏ qua batch không có nhãn hợp lệ
        if loss is None:
            continue

        # B7. Kiểm tra Loss có hợp lệ không
        if not torch.isfinite(loss).item():
            raise RuntimeError(f"Loss không hợp lệ khi training {head_name}")

        # B8. Backward Pass - Tính gradient
        loss.backward()

        # B9. Cập nhật trọng số
        optimizer.step()

        # B10. Thống kê Loss
        total_loss += loss.item() * valid_count
        total_valid_count += valid_count
        progress_bar.set_postfix(
            loss=f"{loss.item():.6f}",
            avg_loss=f"{total_loss / total_valid_count:.6f}",
            refresh=False
        )

    # B11. Kiểm tra dữ liệu
    if total_valid_count == 0:
        raise ValueError( f"Không có nhãn hợp lệ cho head {head_name}")

    # B12. Tính Loss trung bình của Epoch
    average_loss = total_loss / total_valid_count

    return average_loss


# 4. TRAINING MỘT HEAD QUA NHIỀU EPOCH
def train_head(
    model: SmartHomePhoBERT,
    train_loader: DataLoader,
    head_name: str,
    config: TrainingConfig,
    device: torch.device
) -> list:

    # B1. Cấu hình head cần training
    head = configure_head(model, head_name )

    # B2. Khởi tạo hàm Loss (Phân loại nhiều lớp (Multi-class))
    criterion = nn.CrossEntropyLoss(ignore_index=-100)

    # B3. Khởi tạo Optimizer riêng cho head
    optimizer = torch.optim.AdamW(
        head.parameters(),
        lr=config.learning_rate,
        weight_decay=config.weight_decay
    )

    # B4. Xác định thư mục lưu trọng số
    checkpoint_dir = Path(config.checkpoint_dir) / config.run_name / head_name
    

    # B5. Khởi tạo danh sách lịch sử training
    history = []

    # Đếm số tham số được training
    num_trainable_params = 0
    for param in head.parameters():
        if param.requires_grad == True:
            num_trainable_params += param.numel()
    print(num_trainable_params)

    print("\n========================================")
    print("Bắt đầu training head:", head_name)
    print("Thiết bị:", device)
    print("Số Epoch:", config.epochs)
    print("Learning Rate:", config.learning_rate)
    print("Số tham số cần train:", num_trainable_params)
    print("========================================")

    # B6. Training qua từng Epoch
    for epoch in range(1, config.epochs + 1):
        print(
            f"\nHead: {head_name.upper()} | "
            f"Epoch: {epoch}/{config.epochs}"
        )

        # Training một Epoch
        train_loss = train_one_epoch(
            model=model,
            train_loader=train_loader,
            head_name=head_name,
            optimizer=optimizer,
            criterion=criterion,
            device=device
        )

        # B7. Tạo đường dẫn checkpoint
        checkpoint_path = checkpoint_dir / f"epoch_{epoch:03d}.pt"

        # B8. Lưu trọng số của head
        save_checkpoint(head=head, file_path=checkpoint_path)

        # B9. Ghi lại lịch sử training
        epoch_result = {
            "head_name": head_name,
            "epoch": epoch,
            "train_loss": train_loss,
            "checkpoint_path": str(checkpoint_path)
        }

        history.append(epoch_result)

        # B10. In kết quả
        print(
            f"Head: {head_name} | "
            f"Epoch: {epoch}/{config.epochs} | "
            f"Train Loss: {train_loss:.6f}"
        )

    print(f"\nHoàn thành training head: {head_name}")

    return history



# 5. KIỂM THỬ TRAINER
if __name__ == "__main__":

    import tempfile

    from torch.utils.data import Subset

    from model.training_pipeline.scripts.training.utils import (
        get_device,
        set_seed,
        prepare_data,
        create_model,
        load_checkpoint,
        find_checkpoints
    )

    # B1. Khởi tạo cấu hình kiểm thử
    config = TrainingConfig()

    config.epochs = 2
    config.batch_size = 8
    config.run_name = "trainer_test"

    # B2. Chọn thiết bị
    device = get_device(config.device)

    set_seed(config.seed)

    print("\n===== PREPARE DATA =====")

    # B3. Chuẩn bị Dataset thật
    original_loader = prepare_data(
        config,
        split="train"
    )

    # B4. Chỉ lấy 16 mẫu để kiểm thử nhanh
    test_dataset = Subset(
        original_loader.dataset,
        range(16)
    )

    test_loader = DataLoader(
        dataset=test_dataset,
        batch_size=config.batch_size,
        shuffle=False,
        collate_fn=original_loader.collate_fn
    )

    print("Test samples:", len(test_dataset))
    print("Test batches:", len(test_loader))

    # B5. Khởi tạo mô hình
    model = create_model(config, device)

    # B6. Kiểm thử từng Head
    with tempfile.TemporaryDirectory() as temp_dir:

        config.checkpoint_dir = temp_dir

        for head_name in ("intent", "tag", "time"):

            print(f"\n===== TEST {head_name.upper()} =====")

            # Lưu trọng số các Head trước training
            old_weights = {}

            for name in ("intent", "tag", "time"):

                head = get_head(model, name)

                old_weights[name] = {
                    key: value.detach().clone()
                    for key, value in head.state_dict().items()
                }

            # B7. Gọi hàm training thực tế
            history = train_head(
                model=model,
                train_loader=test_loader,
                head_name=head_name,
                config=config,
                device=device
            )

            # B8. Kiểm tra Training History
            assert len(history) == config.epochs

            for epoch_result in history:

                assert epoch_result["head_name"] == head_name

                assert torch.isfinite(
                    torch.tensor(epoch_result["train_loss"])
                ).item()

                assert Path(
                    epoch_result["checkpoint_path"]
                ).is_file()

            print("Training history: PASS")

            # B9. Kiểm tra Head được training
            head = get_head(model, head_name)

            changed = any(
                not torch.equal(
                    value,
                    old_weights[head_name][key]
                )
                for key, value in head.state_dict().items()
            )

            assert changed

            print("Selected head updated: PASS")

            # B10. Kiểm tra các Head khác
            for name in ("intent", "tag", "time"):

                if name == head_name:
                    continue

                other_head = get_head(model, name)

                for key, value in other_head.state_dict().items():

                    assert torch.equal(
                        value,
                        old_weights[name][key]
                    )

                assert all(
                    param.grad is None
                    for param in other_head.parameters()
                )

            print("Other heads unchanged: PASS")

            # B11. Kiểm tra Encoder
            assert all(
                not param.requires_grad
                for param in model.encoder.parameters()
            )

            assert all(
                param.grad is None
                for param in model.encoder.parameters()
            )

            assert not model.encoder.training

            print("Encoder frozen: PASS")

            # B12. Kiểm tra số lượng Checkpoint
            checkpoint_dir = (
                Path(config.checkpoint_dir)
                / config.run_name
                / head_name
            )

            checkpoints = find_checkpoints(
                checkpoint_dir
            )

            assert len(checkpoints) == config.epochs

            print("Checkpoint count: PASS")

            # B13. Sao lưu trọng số sau training
            trained_weights = {
                key: value.detach().clone()
                for key, value in head.state_dict().items()
            }

            # Xóa trọng số hiện tại
            with torch.no_grad():

                for param in head.parameters():
                    param.zero_()

            # Nạp lại Checkpoint cuối cùng
            load_checkpoint(
                head=head,
                file_path=checkpoints[-1],
                device=device
            )

            # So sánh trọng số
            for key, value in head.state_dict().items():

                assert torch.equal(
                    value,
                    trained_weights[key]
                )

            print("Checkpoint restoration: PASS")

            print(f"{head_name.upper()} TRAINER PASSED")

    print("\n===== ALL TRAINER TESTS PASSED =====")