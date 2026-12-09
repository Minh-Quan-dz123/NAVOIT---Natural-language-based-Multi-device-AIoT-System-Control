import json
import shutil
from pathlib import Path

from model.training_pipeline.scripts.training.config import (
    TrainingConfig,
    load_training_config
)

def main():

    # B1. Xác định đường dẫn
    config = TrainingConfig()

    checkpoint_root = Path(config.checkpoint_dir)
    report_root = Path(config.report_dir)

    final_model_dir = Path(config.final_model_dir)
    final_report_dir = report_root / "final_model"

    heads = ["intent", "tag", "time"]

    # Lưu kết quả tốt nhất của từng Head
    best_heads = {}

    reference_config = None
    reference_label_maps = None
    reference_run_dir = None

    # B2. Tìm tất cả Run đã được Validation
    result_paths = sorted(
        report_root.glob("run_*/best_checkpoints.json")
    )

    # B3. Duyệt từng Run
    for result_path in result_paths:

        run_name = result_path.parent.name
        run_dir = checkpoint_root / run_name

        # Đọc cấu hình của Run
        run_config = load_training_config(
            run_dir / "config.json"
        )

        # Đọc bảng ánh xạ nhãn
        with open(
            run_dir / "label_maps.json",
            "r",
            encoding="utf-8"
        ) as file:

            label_maps = json.load(file)

        # Kiểm tra tính tương thích giữa các Run
        if reference_config is None:

            reference_config = run_config
            reference_label_maps = label_maps
            reference_run_dir = run_dir

        elif (
            run_config.model_name != reference_config.model_name
            or run_config.max_length != reference_config.max_length
            or label_maps != reference_label_maps
        ):

            raise ValueError(
                f"Run {run_name} không tương thích"
            )

        # Đọc kết quả Validation của Run
        with open(result_path, "r", encoding="utf-8") as file:

            run_results = json.load(file)

        # B4. So sánh từng Head
        for head_name in heads:

            if head_name not in run_results:
                continue

            candidate = {
                **run_results[head_name],
                "run_name": run_name,
                "best_path": str(
                    run_dir / head_name / "best.pt"
                )
            }

            current_best = best_heads.get(head_name)

            # Ưu tiên F1 cao nhất
            # Nếu F1 bằng nhau thì chọn Loss thấp nhất
            if (
                current_best is None
                or candidate["f1"] > current_best["f1"]
                or (
                    candidate["f1"] == current_best["f1"]
                    and candidate["loss"] < current_best["loss"]
                )
            ):

                best_heads[head_name] = candidate

    # B5. Kiểm tra đã tìm đủ 3 Head chưa
    for head_name in heads:

        if head_name not in best_heads:

            raise ValueError(
                f"Chưa tìm được checkpoint cho {head_name}"
            )

        if not Path(best_heads[head_name]["best_path"]).is_file():

            raise FileNotFoundError(
                best_heads[head_name]["best_path"]
            )

    # B6. Tạo thư mục lưu mô hình cuối cùng
    final_model_dir.mkdir(
        parents=True,
        exist_ok=False
    )

    final_report_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    # B7. Sao chép trọng số tốt nhất
    for head_name in heads:

        result = best_heads[head_name]

        final_path = final_model_dir / f"{head_name}.pt"

        shutil.copyfile(
            result["best_path"],
            final_path
        )

        result["final_path"] = str(final_path)

        print(
            f"{head_name.upper()} | "
            f"Run: {result['run_name']} | "
            f"Epoch: {result['epoch']} | "
            f"F1: {result['f1']:.4f}"
        )

    # B8. Sao chép cấu hình và bảng ánh xạ nhãn
    shutil.copyfile(
        reference_run_dir / "config.json",
        final_model_dir / "config.json"
    )

    shutil.copyfile(
        reference_run_dir / "label_maps.json",
        final_model_dir / "label_maps.json"
    )

    # B9. Lưu báo cáo lựa chọn
    with open(
        final_report_dir / "selected_heads.json",
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            best_heads,
            file,
            ensure_ascii=False,
            indent=4
        )

    print("\n===== COMPARE RUNS COMPLETED =====")


if __name__ == "__main__":
    main()