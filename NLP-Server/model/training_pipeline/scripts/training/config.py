import json

from pathlib import Path
from dataclasses import dataclass, asdict


# Xác định thư mục gốc NLP-Server
TRAINING_DIR = Path(__file__).resolve().parents[2]

MODEL_DIR = TRAINING_DIR.parent

PROJECT_ROOT = MODEL_DIR.parent

DATASET_DIR = MODEL_DIR / "data" / "dataset"

# %% 1. CẤU HÌNH TRAINING

@dataclass
class TrainingConfig:

    # 1. Cấu hình mô hình
    model_name: str = "vinai/phobert-base-v2"
    max_length: int = 256

    # 2. Cấu hình thiết bị training
    # auto, cpu hoặc cuda
    device: str = "auto"

    # 3. Chọn head cần training
    # all, intent, tag hoặc time
    head_name: str = "all"

    # 4. Các tham số training
    epochs: int = 2
    batch_size: int = 8
    learning_rate: float = 0.001
    weight_decay: float = 0.01
    seed: int = 42

    # 5. Đường dẫn tài nguyên

    vncorenlp_dir: str = "D:/vncorenlp"

    dataset_dir: str = str(DATASET_DIR)

    label_maps_path: str = str(
        DATASET_DIR / "config" / "label_maps.json"
    )

    # 6. Đường dẫn lưu kết quả

    checkpoint_dir: str = str(
        TRAINING_DIR / "checkpoints"
    )

    report_dir: str = str(
        TRAINING_DIR / "result" / "reports" / "reports"
    )

    final_model_dir: str = str(
        TRAINING_DIR / "result" / "final_model"
    )

    # 7. Tên lần training
    run_name: str = "run_test_001"


# %% 2. LƯU CẤU HÌNH TRAINING

def save_training_config(config: TrainingConfig, file_path: str):

    path = Path(file_path)

    # Tạo thư mục nếu chưa tồn tại
    path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    # Chuyển TrainingConfig thành dictionary
    config_dict = asdict(config)

    # Ghi cấu hình vào file JSON
    with path.open("w", encoding="utf-8") as file:

        json.dump(
            config_dict,
            file,
            ensure_ascii=False,
            indent=4
        )


# %% 3. ĐỌC CẤU HÌNH TRAINING

def load_training_config(file_path: str) -> TrainingConfig:

    with open(file_path, "r", encoding="utf-8") as file:

        config_dict = json.load(file)

    config = TrainingConfig(**config_dict)

    return config


# %% 4. KIỂM THỬ

if __name__ == "__main__":

    # B1. Khởi tạo cấu hình
    config = TrainingConfig()

    print("\n===== TRAINING CONFIG =====")

    print("Project root:", PROJECT_ROOT)

    for key, value in asdict(config).items():

        print(f"{key}: {value}")

    # B2. Kiểm tra đường dẫn tài nguyên
    print("\n===== RESOURCE CHECK =====")

    dataset_dir = Path(config.dataset_dir)

    assert Path(config.vncorenlp_dir).is_dir(), \
        "Không tìm thấy VnCoreNLP"

    print("VnCoreNLP: PASS")

    assert dataset_dir.is_dir(), \
        "Không tìm thấy Dataset"

    print("Dataset directory: PASS")

    assert Path(config.label_maps_path).is_file(), \
        "Không tìm thấy label_maps.json"

    print("Label maps: PASS")

    # Kiểm tra ba tập dữ liệu
    for split in ("train", "validation", "test"):

        path = dataset_dir / "splits" / f"{split}.jsonl"

        assert path.is_file(), \
            f"Không tìm thấy {path}"

        print(f"{split}.jsonl: PASS")

    # B3. Xác định đường dẫn lưu thử
    config_path = Path(config.checkpoint_dir) / "test_config.json"

    # B4. Lưu cấu hình
    save_training_config(config, config_path)

    print("\nĐã lưu cấu hình")

    # B5. Nạp lại cấu hình
    loaded_config = load_training_config(config_path)

    # B6. So sánh cấu hình
    assert config == loaded_config, \
        "Cấu hình sau khi load không khớp"

    print("Save/Load config: PASS")

    print("\n===== ALL CONFIG TESTS PASSED =====")