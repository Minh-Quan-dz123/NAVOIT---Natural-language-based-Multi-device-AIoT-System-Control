import random
from pathlib import Path

import torch
import torch.nn as nn
from torch.utils.data import DataLoader

from model.training_pipeline.scripts.training.config import TrainingConfig

from model.PhoBERTSmartHome.preprocessing.word_segment import WordSegmenter
from model.PhoBERTSmartHome.preprocessing.phobert_tokenizer import PhoBERTTokenizer
from model.PhoBERTSmartHome.preprocessing.label_alignment import load_label_maps

from model.PhoBERTSmartHome.preprocessing.getdata.dataset import SmartHomeDataset
from model.PhoBERTSmartHome.preprocessing.getdata.dataloader import create_dataloader

from model.PhoBERTSmartHome.nlp.model import SmartHomePhoBERT


# 1. LỰA CHỌN THIẾT BỊ TRAINING
def get_device(device_name: str) -> torch.device:

    if device_name == "auto":
        if torch.cuda.is_available():
            return torch.device("cuda")
        else:
            return torch.device("cpu")

    elif device_name == "cpu":
        return torch.device("cpu")

    elif device_name == "cuda":
        if not torch.cuda.is_available():
            raise RuntimeError("CUDA không khả dụng")
        return torch.device("cuda")

    else:
        raise ValueError("device phải là auto, cpu hoặc cuda")


# 2. THIẾT LẬP RANDOM SEED
def set_seed(seed: int):
    random.seed(seed) # Random của Python
    torch.manual_seed(seed) # Random của PyTorch

    # Random trên GPU CUDA
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


# 3. CHUẨN BỊ DATASET VÀ DATALOADER
def prepare_data(config: TrainingConfig, split: str) -> DataLoader:

    # B1. Khởi tạo WordSegmenter
    segmenter = WordSegmenter(model_dir=config.vncorenlp_dir)

    # B2. Khởi tạo PhoBERTTokenizer
    tokenizer = PhoBERTTokenizer(
        model_name=config.model_name,
        max_length=config.max_length
    )

    # B3. Khởi tạo Dataset
    dataset = SmartHomeDataset(
        split=split,
        segmenter=segmenter,
        tokenizer=tokenizer
    )

    # B4. Kiểm tra dataset
    if len(dataset) == 0:
        raise ValueError(f"Dataset {split} đang rỗng")

    # Kiểm tra sự nhất quán của Label Maps
    label_maps = load_label_maps(Path(config.label_maps_path))

    if dataset.label_maps != label_maps:
        raise ValueError(
            "Label Maps của Dataset và TrainingConfig "
            "không giống nhau"
        )

    # B5. Khởi tạo DataLoader
    data_loader = create_dataloader(
        dataset=dataset,
        batch_size=config.batch_size
    )

    print("Dataset:", split)
    print("Số lượng sample:", len(dataset))
    print("Số lượng batch:", len(data_loader))

    return data_loader


# 4. KHỞI TẠO MÔ HÌNH
def create_model(config: TrainingConfig, device: torch.device) -> SmartHomePhoBERT:

    # B1. Đọc bảng ánh xạ nhãn
    label_maps = load_label_maps(Path(config.label_maps_path))

    # B2. Xác định số lượng nhãn của từng head
    num_intents = len(label_maps["intent2id"])
    num_tag_labels = len(label_maps["tag2id"])
    num_time_labels = len(label_maps["time2id"])

    # B3. Khởi tạo mô hình
    model = SmartHomePhoBERT(
        num_intents=num_intents,
        num_tag_labels=num_tag_labels,
        num_time_labels=num_time_labels,
        model_name=config.model_name,
        freeze_encoder=True
    )

    # B4. Chuyển mô hình sang CPU hoặc GPU
    model.to(device)

    return model


# 5. LẤY HEAD TƯƠNG ỨNG TỪ MODEL
def get_head(model: SmartHomePhoBERT, head_name: str) -> nn.Module:

    if head_name == "intent":
        return model.intent_head
    elif head_name == "tag":
        return model.tag_head
    elif head_name == "time":
        return model.time_head
    else:
        raise ValueError(f"Head không hợp lệ: {head_name}")


# 6. LƯU TRỌNG SỐ CỦA MỘT HEAD
def save_checkpoint(head: nn.Module, file_path: str):

    # B1. Xác định đường dẫn lưu file
    path = Path(file_path)

    # B2. Tạo thư mục nếu chưa tồn tại
    path.parent.mkdir(parents=True,exist_ok=True)

    # B3. Lấy trọng số của head
    state_dict = head.state_dict()

    # B4. Lưu trọng số vào file
    torch.save(state_dict, path)

    print("Đã lưu checkpoint:", path)


# 7. NẠP TRỌNG SỐ CỦA MỘT HEAD
def load_checkpoint(head: nn.Module, file_path: str, device: torch.device):

    # B1. Xác định đường dẫn checkpoint
    path = Path(file_path)
    # B2. Kiểm tra file có tồn tại không
    if not path.is_file():
        raise FileNotFoundError(f"Không tìm thấy checkpoint: {path}")

    # B3. Đọc trọng số từ file
    state_dict = torch.load(
        path,
        map_location=device,
        weights_only=True
    )

    # B4. Nạp trọng số vào head
    head.load_state_dict(state_dict)
    print("Đã nạp checkpoint:", path)


# 8. TÌM DANH SÁCH CHECKPOINT
def find_checkpoints( directory: str) -> list[Path]:

    # B1. Xác định thư mục
    path = Path(directory)

    # B2. Kiểm tra thư mục
    if not path.is_dir():
        raise FileNotFoundError(f"Không tìm thấy thư mục: {path}")

    # B3. Tìm các file trọng số theo epoch
    checkpoints = list( path.glob("epoch_*.pt"))

    # B4. Sắp xếp theo tên file
    checkpoints.sort()

    # B5. Kiểm tra kết quả
    if len(checkpoints) == 0:
        raise FileNotFoundError(f"Không tìm thấy checkpoint trong {path}")

    return checkpoints


# 9. KIỂM THỬ
if __name__ == "__main__":

    import tempfile

    # B1. Khởi tạo cấu hình
    config = TrainingConfig()

    # B2. Kiểm tra thiết bị
    device = get_device(config.device)

    print("\n===== DEVICE TEST =====")
    print("Device:", device)
    print("PASS")

    # B3. Thiết lập random seed
    set_seed(config.seed)

    # B4. Kiểm tra khởi tạo mô hình
    print("\n===== MODEL TEST =====")

    model = create_model(config, device)

    # B5. Kiểm tra Encoder đã đóng băng
    assert all(
        not param.requires_grad
        for param in model.encoder.parameters()
    )

    print("Encoder frozen: PASS")

    # B6. Kiểm tra từng Head
    print("\n===== HEAD TEST =====")

    for head_name in ("intent", "tag", "time"):

        head = get_head(model, head_name)

        num_params = sum(
            param.numel()
            for param in head.parameters()
        )

        print(f"{head_name}: {num_params} parameters")

    # B7. Kiểm tra lưu và nạp Checkpoint
    print("\n===== CHECKPOINT TEST =====")

    with tempfile.TemporaryDirectory() as temp_dir:

        checkpoint_path = Path(temp_dir) / "epoch_001.pt"

        head = get_head(model, "intent")

        # Sao chép trọng số ban đầu
        original_weights = {
            key: value.detach().clone()
            for key, value in head.state_dict().items()
        }

        # Lưu checkpoint
        save_checkpoint(head, checkpoint_path)

        # Kiểm tra tìm checkpoint
        checkpoints = find_checkpoints(temp_dir)

        assert len(checkpoints) == 1
        assert checkpoints[0] == checkpoint_path

        print("Find checkpoint: PASS")

        # Thay đổi trọng số để kiểm tra khả năng khôi phục
        with torch.no_grad():

            for param in head.parameters():
                param.zero_()

        # Nạp lại checkpoint
        load_checkpoint(
            head,
            checkpoint_path,
            device
        )

        # So sánh trọng số sau khi nạp
        for key, value in head.state_dict().items():

            assert torch.equal(
                value,
                original_weights[key]
            )

        print("Save/Load checkpoint: PASS")

    # B8. Hoàn thành
    print("\n===== ALL UTILS TESTS PASSED =====")