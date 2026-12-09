import json
import shutil
from pathlib import Path

from model.training_pipeline.scripts.training.config import (
    TrainingConfig,
    load_training_config
)

from model.training_pipeline.scripts.training.utils import (
    get_device,
    prepare_data,
    create_model,
    get_head,
    load_checkpoint,
    find_checkpoints
)

from model.training_pipeline.scripts.training.evaluator import evaluate_head


def main():

    # B1. Xác định Run cần đánh giá
    current_config = TrainingConfig()

    checkpoint_dir = (
        Path(current_config.checkpoint_dir)
        / current_config.run_name
    )

    report_dir = (
        Path(current_config.report_dir)
        / current_config.run_name
    )

    # B2. Đọc cấu hình đã sử dụng khi training
    config = load_training_config(
        checkpoint_dir / "config.json"
    )

    # Sử dụng đường dẫn và thiết bị trên máy hiện tại
    config.device = current_config.device
    config.vncorenlp_dir = current_config.vncorenlp_dir
    config.dataset_dir = current_config.dataset_dir
    config.label_maps_path = str(
        checkpoint_dir / "label_maps.json"
    )

    device = get_device(config.device)

    # B3. Chuẩn bị Validation Dataset và model
    validation_loader = prepare_data(
        config=config,
        split="validation"
    )

    model = create_model(
        config=config,
        device=device
    )

    # B4. Xác định các Head đã training
    if config.head_name == "all":
        heads = ["intent", "tag", "time"]
    else:
        heads = [config.head_name]

    # B5. Khởi tạo danh sách kết quả
    validation_results = []

    best_checkpoints = {}

    # B6. Đánh giá từng Head
    for head_name in heads:

        print(f"\n===== VALIDATE {head_name.upper()} =====")

        head = get_head(model, head_name)

        head_dir = checkpoint_dir / head_name

        checkpoints = find_checkpoints(head_dir)

        best_result = None

        # B7. Đánh giá từng checkpoint
        for checkpoint_path in checkpoints:

            load_checkpoint(
                head=head,
                file_path=checkpoint_path,
                device=device
            )

            metrics = evaluate_head(
                model=model,
                data_loader=validation_loader,
                head_name=head_name,
                device=device
            )

            epoch = int(
                checkpoint_path.stem.split("_")[-1]
            )

            result = {
                "head_name": head_name,
                "epoch": epoch,
                "checkpoint_path": str(checkpoint_path),
                **metrics
            }

            validation_results.append(result)

            # B8. So sánh với checkpoint tốt nhất
            if (
                best_result is None
                or result["f1"] > best_result["f1"]
                or (
                    result["f1"] == best_result["f1"]
                    and result["loss"] < best_result["loss"]
                )
            ):

                best_result = result

            print(
                f"Epoch {epoch:03d} | "
                f"Loss: {metrics['loss']:.4f} | "
                f"Accuracy: {metrics['accuracy']:.4f} | "
                f"F1: {metrics['f1']:.4f}"
            )

        # B9. Lưu checkpoint tốt nhất
        best_path = head_dir / "best.pt"

        shutil.copyfile(
            best_result["checkpoint_path"],
            best_path
        )

        best_checkpoints[head_name] = {
            **best_result,
            "best_path": str(best_path)
        }

        print(
            f"Best Epoch: {best_result['epoch']} | "
            f"Best F1: {best_result['f1']:.4f}"
        )

    # B10. Lưu báo cáo
    report_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    with open(
        report_dir / "validation_results.json",
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            validation_results,
            file,
            ensure_ascii=False,
            indent=4
        )

    with open(
        report_dir / "best_checkpoints.json",
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            best_checkpoints,
            file,
            ensure_ascii=False,
            indent=4
        )

    print("\n===== VALIDATION COMPLETED =====")


if __name__ == "__main__":

    main()