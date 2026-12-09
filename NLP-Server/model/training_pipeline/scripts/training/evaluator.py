import torch
import torch.nn as nn

from torch.utils.data import DataLoader

from sklearn.metrics import (
    accuracy_score,
    precision_recall_fscore_support
)

from seqeval.metrics import (
    precision_score,
    recall_score,
    f1_score
)

from seqeval.scheme import IOB2

from model.PhoBERTSmartHome.nlp.model import SmartHomePhoBERT
from model.training_pipeline.scripts.training.trainer import compute_loss

from tqdm.auto import tqdm


# 1. Tính các chỉ số đánh giá
def compute_metrics(
    predictions: list,  # Danh sách nhãn mà model dự đoán
    labels: list,       # Danh sách nhãn đúng trong Dataset
    head_name: str,     # Head đang được đánh giá
    label_maps: dict    # Bảng ánh xạ giữa ID và tên nhãn
) -> dict:

    if head_name not in ("intent", "tag", "time"):
        raise ValueError(f"Head không hợp lệ: {head_name}")

    # Đánh giá Intent Head
    if head_name == "intent":
        accuracy = accuracy_score(labels, predictions)
        precision, recall, f1, _ = precision_recall_fscore_support(
            labels,
            predictions,
            labels=list(label_maps["intent2id"].values()),
            average="macro",
            zero_division=0
        )

    # Đánh giá Tag Head và Time Head
    else:
        if head_name == "tag":
            id2label = label_maps["id2tag"]
        else:
            id2label = label_maps["id2time"]

        # Danh sách các nhãn BIO của từng câu
        true_sequences = []
        pred_sequences = []

        # Danh sách nhãn dùng để tính Accuracy
        flat_labels = []
        flat_predictions = []

        for pred_seq, label_seq in zip(predictions, labels):

            true_bio = []
            pred_bio = []

            for pred_id, label_id in zip(pred_seq, label_seq):

                # Bỏ qua padding, special token
                # và các subword phụ
                if label_id == -100:
                    continue

                # Chuyển ID thành nhãn BIO
                true_bio.append(id2label[str(label_id)])

                pred_bio.append(id2label[str(pred_id)])

                # Lưu ID để tính Accuracy
                flat_labels.append(label_id)

                flat_predictions.append(pred_id)

            true_sequences.append(true_bio)

            pred_sequences.append(pred_bio)

        # Accuracy ở cấp độ word
        accuracy = accuracy_score(
            flat_labels,
            flat_predictions
        )

        # Precision ở cấp độ Entity
        precision = precision_score(
            true_sequences,
            pred_sequences,
            mode="strict",
            scheme=IOB2,
            zero_division=0
        )

        # Recall ở cấp độ Entity
        recall = recall_score(
            true_sequences,
            pred_sequences,
            mode="strict",
            scheme=IOB2,
            zero_division=0
        )

        # F1 ở cấp độ Entity
        f1 = f1_score(
            true_sequences,
            pred_sequences,
            mode="strict",
            scheme=IOB2,
            zero_division=0
        )

    return {
        "accuracy": float(accuracy),
        "precision": float(precision),
        "recall": float(recall),
        "f1": float(f1)
    }


# 2. Đánh giá một Head
def evaluate_head(
    model: SmartHomePhoBERT,
    data_loader: DataLoader,
    head_name: str,
    device: torch.device
) -> dict:

    # Chuyển model sang chế độ đánh giá
    model.eval()

    # Khởi tạo hàm tính Loss
    criterion = nn.CrossEntropyLoss(
        ignore_index=-100
    )

    total_loss = 0.0

    total_valid_count = 0

    all_predictions = []

    all_labels = []

    label_maps = data_loader.dataset.label_maps

    # Không tính Gradient trong quá trình đánh giá
    with torch.inference_mode():

        progress_bar = tqdm(
            data_loader,
            desc=f"Evaluating {head_name}",
            total=len(data_loader),
            unit="batch",
            dynamic_ncols=True
        )


        for batch in progress_bar:

            # B1. Chuyển Tensor sang thiết bị
            for key in batch:
                batch[key] = batch[key].to(device)

            # B2. Forward
            outputs = model(
                input_ids=batch["input_ids"],
                attention_mask=batch["attention_mask"]
            )

            # B3. Tính Loss
            loss, valid_count = compute_loss(
                outputs=outputs,
                batch=batch,
                head_name=head_name,
                criterion=criterion
            )

            if loss is None:
                continue

            if not torch.isfinite(loss).item():
                raise RuntimeError( f"Loss không hợp lệ khi đánh giá {head_name}" )

            # B4. Chọn logits và labels của Head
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

                raise ValueError(
                    f"Head không hợp lệ: {head_name}"
                )

            # B5. Lấy nhãn dự đoán
            predictions = torch.argmax(
                logits,
                dim=-1
            )

            # B6. Lưu kết quả dự đoán và nhãn đúng
            all_predictions.extend(
                predictions.cpu().tolist()
            )

            all_labels.extend(
                labels.cpu().tolist()
            )

            # B7. Thống kê Loss
            total_loss += loss.item() * valid_count
            total_valid_count += valid_count

            progress_bar.set_postfix(
                avg_loss=f"{total_loss / total_valid_count:.4f}",
                refresh=False
            )


    if total_valid_count == 0:
        raise ValueError("Không có nhãn hợp lệ để đánh giá")

    # B8. Tính Loss trung bình
    average_loss = total_loss / total_valid_count

    # B9. Tính các chỉ số đánh giá
    metrics = compute_metrics(
        predictions=all_predictions,
        labels=all_labels,
        head_name=head_name,
        label_maps=label_maps
    )

    metrics["loss"] = average_loss

    return metrics

# evaluator.py
# │
# ├── compute_metrics()
# │   └── Tính Accuracy, Precision, Recall, F1
# │
# └── evaluate_head()
#     ├── Cho model dự đoán
#     ├── Gọi compute_loss() từ trainer.py
#     ├── Thu thập kết quả dự đoán
#     ├── Gọi compute_metrics()
#     └── Trả về kết quả đánh giá


# 3. KIỂM THỬ EVALUATOR
if __name__ == "__main__":

    import math

    from pathlib import Path

    from model.training_pipeline.scripts.training.config import TrainingConfig

    from model.training_pipeline.scripts.training.utils import (
        get_device,
        set_seed,
        prepare_data,
        create_model,
        get_head
    )

    from model.PhoBERTSmartHome.preprocessing.label_alignment import load_label_maps

    # B1. Khởi tạo cấu hình
    config = TrainingConfig()

    device = get_device(config.device)

    set_seed(config.seed)

    label_maps = load_label_maps(
        Path(config.label_maps_path)
    )

    # ========================================
    # TEST 1. INTENT METRICS
    # ========================================

    print("\n===== INTENT METRICS TEST =====")

    labels = list(label_maps["intent2id"].values())

    # Giả sử model dự đoán đúng tất cả
    predictions = labels.copy()

    metrics = compute_metrics(
        predictions=predictions,
        labels=labels,
        head_name="intent",
        label_maps=label_maps
    )

    for name, value in metrics.items():

        print(f"{name}: {value:.6f}")

        assert math.isclose(value, 1.0)

    print("INTENT METRICS PASSED")

    # ========================================
    # TEST 2. TAG VÀ TIME METRICS
    # ========================================

    for head_name in ("tag", "time"):

        print(f"\n===== {head_name.upper()} METRICS TEST =====")

        # Lấy ID từ label maps thực tế
        if head_name == "tag":

            label2id = label_maps["tag2id"]

            o = label2id["O"]
            b = label2id["B-TAG"]
            i = label2id["I-TAG"]

        else:

            label2id = label_maps["time2id"]

            o = label2id["O"]
            b = label2id["B-DURATION"]
            i = label2id["I-DURATION"]

        # Hai Entity đúng trong Dataset
        labels = [
            [-100, o, b, i, b, i, -100]
        ]

        # Model nhận diện thiếu một phần Entity đầu
        predictions = [
            [o, o, b, o, b, i, o]
        ]

        metrics = compute_metrics(
            predictions=predictions,
            labels=labels,
            head_name=head_name,
            label_maps=label_maps
        )

        for name, value in metrics.items():

            print(f"{name}: {value:.6f}")

        # Kết quả đã biết trước
        assert math.isclose(metrics["accuracy"], 0.8)
        assert math.isclose(metrics["precision"], 0.5)
        assert math.isclose(metrics["recall"], 0.5)
        assert math.isclose(metrics["f1"], 0.5)

        print(f"{head_name.upper()} METRICS PASSED")

    # ========================================
    # TEST 3. ĐÁNH GIÁ DATASET THẬT
    # ========================================

    print("\n===== PREPARE VALIDATION DATA =====")

    original_loader = prepare_data(
        config=config,
        split="validation"
    )

    # Chỉ đánh giá 16 mẫu đầu tiên.
    # Giữ nguyên Dataset để truy cập label_maps.
    test_loader = DataLoader(
        dataset=original_loader.dataset,
        batch_size=8,
        sampler=range(16),
        collate_fn=original_loader.collate_fn
    )

    print("Test samples:", len(test_loader.sampler))
    print("Test batches:", len(test_loader))

    # Khởi tạo model
    model = create_model(config, device)

    # Sao lưu trọng số của 3 Head
    old_weights = {}

    for head_name in ("intent", "tag", "time"):

        head = get_head(model, head_name)

        old_weights[head_name] = {
            key: value.detach().clone()
            for key, value in head.state_dict().items()
        }

    # Đánh giá từng Head
    for head_name in ("intent", "tag", "time"):

        print(f"\n===== EVALUATE {head_name.upper()} =====")

        # Chủ động chuyển sang train mode trước
        # để kiểm tra evaluator có gọi eval() không
        model.train()

        metrics = evaluate_head(
            model=model,
            data_loader=test_loader,
            head_name=head_name,
            device=device
        )

        # Kiểm tra các chỉ số
        for name in ("accuracy", "precision", "recall", "f1"):

            value = metrics[name]

            print(f"{name}: {value:.6f}")

            assert math.isfinite(value)
            assert 0.0 <= value <= 1.0

        # Kiểm tra Loss
        loss = metrics["loss"]

        print(f"loss: {loss:.6f}")

        assert math.isfinite(loss)
        assert loss >= 0

        # Kiểm tra evaluation mode
        assert not model.training
        assert not model.encoder.training
        assert not model.dropout.training

        print("Evaluation mode: PASS")

        # Kiểm tra không phát sinh gradient
        assert all(
            param.grad is None
            for param in model.parameters()
        )

        print("Gradient: NONE")

        # Kiểm tra trọng số của cả 3 Head
        for name in ("intent", "tag", "time"):

            head = get_head(model, name)

            for key, value in head.state_dict().items():

                assert torch.equal(
                    value,
                    old_weights[name][key]
                )

        print("Head weights unchanged: PASS")

        print(f"{head_name.upper()} EVALUATOR PASSED")

    print("\n===== ALL EVALUATOR TESTS PASSED =====")