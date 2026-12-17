import json
import torch
import torch.nn as nn

from pathlib import Path
from tqdm.auto import tqdm

from ..PhoBERTSmartHome.model import PhoBERTSmartHome
from ..PhoBERTSmartHome.processors.combineSubword import CombineSubword
from ..trainingPipeline.dataset import DatasetSmartHome
from ..trainingPipeline.dataloader import DataLoaderSmartHome
from .choice_best_heads import scoreIntent, scoreTag, scoreTime


BUILD_MODEL_PATH = Path(__file__).resolve().parents[1]
CONFIG_PATH = Path(__file__).resolve().parent/"best_heads.json"
RESULT_PATH = Path(__file__).resolve().parent/"test_result.json"


def test_best_heads():

    # B1. Đọc thông tin của 3 Head tốt nhất
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        best_heads = json.load(f)

    intent_path = BUILD_MODEL_PATH/best_heads["intent_head"]["checkpoint_path"]
    tag_path = BUILD_MODEL_PATH/best_heads["tag_head"]["checkpoint_path"]
    time_path = BUILD_MODEL_PATH/best_heads["time_head"]["checkpoint_path"]

    print(f"Intent checkpoint: {intent_path}")
    print(f"Tag checkpoint: {tag_path}")
    print(f"Time checkpoint: {time_path}")

    # B2. Khởi tạo Model và load trọng số của từng Head
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    model = PhoBERTSmartHome()

    intent_checkpoint = torch.load(intent_path, map_location="cpu", weights_only=True)
    tag_checkpoint = torch.load(tag_path, map_location="cpu", weights_only=True)
    time_checkpoint = torch.load(time_path, map_location="cpu", weights_only=True)

    model.intent_head.load_state_dict(intent_checkpoint["intent_head"])
    model.tag_head.load_state_dict(tag_checkpoint["tag_head"])
    model.time_head.load_state_dict(time_checkpoint["time_head"])

    model.to(device)
    model.eval()

    print("Đã load thành công trọng số của 3 Head")

    # B3. Khởi tạo Dataset và DataLoader Test
    dataset_test = DatasetSmartHome("test")
    dataLoaderSmartHome_test = DataLoaderSmartHome(dataset=dataset_test, batch_size=1, shuffle=False)

    combineSubword = CombineSubword()

    if len(dataset_test) == 0:
        raise ValueError("Dataset Test không có dữ liệu")

    # B4. Khởi tạo các hàm Loss
    intent_loss_function = nn.CrossEntropyLoss()
    tag_loss_function = nn.CrossEntropyLoss(ignore_index=-100)
    time_loss_function = nn.CrossEntropyLoss(ignore_index=-100)

    intent_loss_total = 0.0
    tag_loss_total = 0.0
    time_loss_total = 0.0

    # B5. Khởi tạo các biến thống kê giống Validation

    # 5.1. Intent Head
    intent_label_arr: list[int] = [0]*6
    true_predicted_label_arr: list[int] = [0]*6
    predicted_label_arr: list[int] = [0]*6

    count: list[int] = [0]*6
    true_count: list[int] = [0]*6

    # 5.2. Tag Head - Sentence Level
    count_sentence = 0
    true_predicted_count_sentence = 0

    # 5.3. Tag Head - Entity Level
    total_tag = 0
    total_true_predicted_tag = 0
    total_predicted_tag = 0

    # 5.4. Time Head - Entity Level
    # Thứ tự: Duration, Delay, Start, End
    total_time: list[int] = [0]*4
    total_true_predicted_time: list[int] = [0]*4
    total_predicted_time: list[int] = [0]*4

    # B6. Tiến hành Test
    progress_bar = tqdm(dataLoaderSmartHome_test, desc="Testing", unit="batch", dynamic_ncols=True)

    with torch.no_grad():

        for batch in progress_bar:

            # 6.1. Đẩy dữ liệu lên Device
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            intent_labels = batch["intent_label"].to(device)
            tag_labels = batch["tag_labels"].to(device)
            time_labels = batch["time_labels"].to(device)
            word_ids = batch["word_ids"]

            # 6.2. Forward
            outputs = model.forward(batch_input_ids=input_ids, batch_attention_mask=attention_mask)

            intent_logits = outputs["intent_logits"]
            tag_logits = outputs["tag_logits"]
            time_logits = outputs["time_logits"]

            # 6.3. Tính Loss
            intent_loss = intent_loss_function(intent_logits, intent_labels)
            tag_loss = tag_loss_function(tag_logits.transpose(1, 2), tag_labels)
            time_loss = time_loss_function(time_logits.transpose(1, 2), time_labels)

            intent_loss_total += intent_loss.item()
            tag_loss_total += tag_loss.item()
            time_loss_total += time_loss.item()

            # 6.4. Thống kê Intent Head
            for i in range(len(intent_logits)):

                predicted_id_label = intent_logits[i].argmax().item()
                id_label = intent_labels[i].item()

                count[id_label] += 1
                intent_label_arr[id_label] += 1
                predicted_label_arr[predicted_id_label] += 1

                if predicted_id_label == id_label:
                    true_predicted_label_arr[id_label] += 1
                    true_count[id_label] += 1

            # 6.5. Thống kê Tag Head
            for i in range(len(tag_logits)):

                predicted_tag_labels = tag_logits[i].argmax(dim=-1).tolist()

                predicted_result = combineSubword.extractTagNoString(word_ids[i], predicted_tag_labels)

                real_result = combineSubword.extractTagNoString(word_ids[i], tag_labels[i].tolist())

                # Sentence Level
                count_sentence += 1

                if predicted_result == real_result:
                    true_predicted_count_sentence += 1

                # Entity Level
                total_tag += len(real_result)
                total_predicted_tag += len(predicted_result)

                for entity in predicted_result:
                    if entity in real_result:
                        total_true_predicted_tag += 1

            # 6.6. Thống kê Time Head
            for i in range(len(time_logits)):

                predicted_time_labels = time_logits[i].argmax(dim=-1).tolist()

                predicted_result = combineSubword.extractTimeNoString(word_ids[i], predicted_time_labels)

                real_result = combineSubword.extractTimeNoString(word_ids[i], time_labels[i].tolist())

                for entity in predicted_result:

                    # Ánh xạ loại Entity sang vị trí trong mảng thống kê
                    # Label 1,2 => 0: Duration
                    # Label 3,4 => 1: Delay
                    # Label 5,6 => 2: Start
                    # Label 7,8 => 3: End
                    index = (entity[0][1]-1)//2

                    total_predicted_time[index] += 1

                    if entity in real_result:
                        total_true_predicted_time[index] += 1

                for entity in real_result:

                    index = (entity[0][1]-1)//2

                    total_time[index] += 1

    # B7. Tính các chỉ số đánh giá và lưu kết quả

    test_result = {
        "num_samples": len(dataset_test),
        "best_heads": best_heads,
        "intent": {},
        "tag": {},
        "schedule": {},
        "test_loss": {},
        "scores": {}
    }

    print("\n========== KẾT QUẢ TEST ==========")

    # 7.1. Intent Head - Accuracy tổng thể
    accuracy = sum(true_count)/sum(count) if sum(count) > 0 else 0

    test_result["intent"]["accuracy"] = accuracy

    print("1. Các chỉ số đánh giá Intent:")
    print(f"    - Accuracy tổng thể: {accuracy:.4f}")

    # 7.2. Intent Head - Chỉ số của từng nhãn
    for i in range(6):

        recall = true_predicted_label_arr[i]/intent_label_arr[i] if intent_label_arr[i] > 0 else 0
        precision = true_predicted_label_arr[i]/predicted_label_arr[i] if predicted_label_arr[i] > 0 else 0
        f1_score = 2*recall*precision/(recall+precision) if recall+precision > 0 else 0

        label = combineSubword.getLabelIntent(i)

        test_result["intent"][label] = {
            "recall": recall,
            "precision": precision,
            "f1_score": f1_score
        }

        print(f" 1.{i+1}. Với nhãn {label}:")
        print(f"    - Recall    : {recall:.4f}")
        print(f"    - Precision : {precision:.4f}")
        print(f"    - F1-score  : {f1_score:.4f}")

    # 7.3. Tag Head - Sentence Level
    accuracy = true_predicted_count_sentence/count_sentence if count_sentence > 0 else 0

    test_result["tag"]["sentence_accuracy"] = accuracy

    print("2. Các chỉ số đánh giá Tag - Sentence Level:")
    print(f"    - Accuracy: {accuracy:.4f}")

    # 7.4. Tag Head - Entity Level
    recall = total_true_predicted_tag/total_tag if total_tag > 0 else 0
    precision = total_true_predicted_tag/total_predicted_tag if total_predicted_tag > 0 else 0
    f1_score = 2*recall*precision/(recall+precision) if recall+precision > 0 else 0

    test_result["tag"]["entity_level"] = {
        "recall": recall,
        "precision": precision,
        "f1_score": f1_score
    }

    print("3. Các chỉ số đánh giá Tag - Entity Level:")
    print(f"    - Recall    : {recall:.4f}")
    print(f"    - Precision : {precision:.4f}")
    print(f"    - F1-score  : {f1_score:.4f}")

    # 7.5. Time Head - Entity Level
    schedule_types = ["duration", "delay", "start", "end"]

    print("4. Các chỉ số đánh giá Schedule - Entity Level:")

    for i in range(4):

        recall = total_true_predicted_time[i]/total_time[i] if total_time[i] > 0 else 0
        precision = total_true_predicted_time[i]/total_predicted_time[i] if total_predicted_time[i] > 0 else 0
        f1_score = 2*recall*precision/(recall+precision) if recall+precision > 0 else 0

        test_result["schedule"][schedule_types[i]] = {
            "recall": recall,
            "precision": precision,
            "f1_score": f1_score
        }

        print(f" 4.{i+1}. {schedule_types[i]}:")
        print(f"    - Recall    : {recall:.4f}")
        print(f"    - Precision : {precision:.4f}")
        print(f"    - F1-score  : {f1_score:.4f}")

    # 7.6. Tính Loss trung bình theo Batch
    num_batch = len(dataLoaderSmartHome_test)

    aver_for_batch_intent_loss = intent_loss_total/num_batch
    aver_for_batch_tag_loss = tag_loss_total/num_batch
    aver_for_batch_time_loss = time_loss_total/num_batch

    test_result["test_loss"] = {
        "intent_loss": aver_for_batch_intent_loss,
        "tag_loss": aver_for_batch_tag_loss,
        "time_loss": aver_for_batch_time_loss
    }

    print(f"5. Loss trung bình theo {num_batch} batch khi TEST:")
    print(f"    - Intent Loss: {aver_for_batch_intent_loss:.4f}")
    print(f"    - Tag Loss   : {aver_for_batch_tag_loss:.4f}")
    print(f"    - Time Loss  : {aver_for_batch_time_loss:.4f}")

    # B8. Tính điểm theo công thức đã xây dựng trong choice_best_heads.py
    test_result["scores"] = {
        "intent_head": scoreIntent(test_result),
        "tag_head": scoreTag(test_result),
        "time_head": scoreTime(test_result)
    }

    print("6. Điểm tổng hợp của từng Head:")

    for head, score in test_result["scores"].items():
        print(f"    - {head}: {score:.6f}")

    # B9. Lưu toàn bộ kết quả Test
    with open(RESULT_PATH, "w", encoding="utf-8") as f:
        json.dump(test_result, f, ensure_ascii=False, indent=4)

    print(f"\nĐã lưu kết quả Test tại: {RESULT_PATH}")

    return test_result


if __name__ == "__main__":
    test_best_heads()