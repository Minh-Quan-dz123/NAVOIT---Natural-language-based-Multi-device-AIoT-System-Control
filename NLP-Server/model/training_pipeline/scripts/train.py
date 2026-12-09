import json
import shutil
from pathlib import Path

from model.training_pipeline.scripts.training.config import (
    TrainingConfig,
    save_training_config
)

from model.training_pipeline.scripts.training.utils import (
    get_device,
    set_seed,
    prepare_data,
    create_model
)

from model.training_pipeline.scripts.training.trainer import train_head


def main():

    # B1. Khởi tạo cấu hình training
    config = TrainingConfig()

    # B2. Xác định thiết bị và seed
    device = get_device(config.device)
    set_seed(config.seed)

    # B3. Xác định thư mục lưu kết quả
    checkpoint_dir = Path(config.checkpoint_dir) / config.run_name
    report_dir = Path(config.report_dir) / config.run_name

    # Tránh ghi đè kết quả của lần training trước
    if checkpoint_dir.exists() or report_dir.exists():
        raise FileExistsError(
            f"Run {config.run_name} đã tồn tại. "
            "Hãy sử dụng run_name khác."
        )

    # B4. Xác định các Head cần training
    if config.head_name == "all":
        heads = ["intent", "tag", "time"]
    elif config.head_name in ["intent", "tag", "time"]:
        heads = [config.head_name]
    else:
        raise ValueError( f"Head không hợp lệ: {config.head_name}")

    # B5. Chuẩn bị Training Dataset và DataLoader
    train_loader = prepare_data(
        config=config,
        split="train"
    )

    # B6. Khởi tạo model
    model = create_model(
        config=config,
        device=device
    )

    # B7. Tạo thư mục lưu kết quả
    checkpoint_dir.mkdir(parents=True, exist_ok=False)
    report_dir.mkdir(parents=True, exist_ok=False)

    # B8. Lưu cấu hình training
    save_training_config(
        config=config,
        file_path=checkpoint_dir / "config.json"
    )

    # Lưu bảng ánh xạ nhãn
    shutil.copyfile(
        config.label_maps_path,
        checkpoint_dir / "label_maps.json"
    )

    # B9. Khởi tạo danh sách lịch sử training
    history = []
    print("\n========== START TRAINING ==========")
    print("Run:", config.run_name)
    print("Device:", device)
    print("Heads:", heads)
    print("Epochs:", config.epochs)
    print("Batch size:", config.batch_size)
    print("Learning rate:", config.learning_rate)

    # B10. Training lần lượt từng Head
    for head_name in heads:

        head_history = train_head(
            model=model,
            train_loader=train_loader,
            head_name=head_name,
            config=config,
            device=device
        )

        # Gộp lịch sử training của Head vào history
        history.extend(head_history)

        # Lưu lịch sử sau khi train xong mỗi Head
        history_path = report_dir / "train_history.json"

        with open(history_path, "w", encoding="utf-8") as file:

            json.dump(
                history,
                file,
                ensure_ascii=False,
                indent=4
            )

    print("\n========== TRAINING COMPLETED ==========")
    print("Checkpoints:", checkpoint_dir)
    print("Reports:", report_dir)


if __name__ == "__main__":

    main()