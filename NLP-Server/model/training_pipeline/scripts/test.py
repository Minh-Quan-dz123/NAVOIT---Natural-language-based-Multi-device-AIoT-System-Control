import json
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
    load_checkpoint
)

from model.training_pipeline.scripts.training.evaluator import evaluate_head


def main():

    # B1. Xác định thư mục chứa mô hình cuối cùng
    current_config = TrainingConfig()

    final_model_dir = Path(current_config.final_model_dir)
    report_dir = (
        Path(current_config.report_dir) / "final_model"
    )

    # B2. Đọc cấu hình đã lưu
    config = load_training_config(
        final_model_dir / "config.json"
    )

    config.device = current_config.device

    config.vncorenlp_dir = current_config.vncorenlp_dir

    config.dataset_dir = current_config.dataset_dir

    config.label_maps_path = str(
        final_model_dir / "label_maps.json"
    )

    device = get_device(config.device)

    # B3. Khởi tạo Test DataLoader
    test_loader = prepare_data(
        config=config,
        split="test"
    )

    # B4. Khởi tạo model
    model = create_model(
        config=config,
        device=device
    )

    heads = ["intent", "tag", "time"]

    # B5. Nạp trọng số của 3 Head
    for head_name in heads:

        head = get_head(model, head_name)

        checkpoint_path = (
            final_model_dir / f"{head_name}.pt"
        )

        load_checkpoint(
            head=head,
            file_path=checkpoint_path,
            device=device
        )

    # B6. Đánh giá từng Head
    test_results = {}

    for head_name in heads:

        metrics = evaluate_head(
            model=model,
            data_loader=test_loader,
            head_name=head_name,
            device=device
        )

        test_results[head_name] = metrics

        print(f"\n===== TEST {head_name.upper()} =====")

        for key, value in metrics.items():

            print(f"{key}: {value:.4f}")

    # B7. Lưu kết quả Test
    report_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    with open(
        report_dir / "test_results.json",
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            test_results,
            file,
            ensure_ascii=False,
            indent=4
        )

    print("\n===== TEST COMPLETED =====")


if __name__ == "__main__":
    main()