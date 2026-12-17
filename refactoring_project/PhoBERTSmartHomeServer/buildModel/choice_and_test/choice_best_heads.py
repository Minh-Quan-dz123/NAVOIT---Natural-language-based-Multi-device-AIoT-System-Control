import csv
import json
import math
from pathlib import Path

BUILD_MODEL_PATH = Path(__file__).resolve().parents[1]
RESULT_PATH = BUILD_MODEL_PATH/"trainingPipeline"/"result"
CONFIG_PATH = Path(__file__).resolve().parent/"best_heads.json"
CSV_PATH = Path(__file__).resolve().parent/"all_results.csv"

NUM_RUNS = 7
NUM_EPOCHS = 20
# buildModel/
# ├── trainingPipeline/
# │   └── result/
# │       ├── run_0/
# │       ├── run_1/
# │       └── ... run_6/
# ├── choice_and_test/
# │   ├── choice_best_heads.py
# │   └── best_heads.json          # tự sinh sau khi chạy chương trình
# └── PhoBERTSmartHome/

# {
#     "config": {
#         "model_name": "vinai/phobert-base-v2",
#         "max_length": 128,
#         "dropout": 0.1,
#         "seed": 42,
#         "device": "cuda",
#         "training_mode": "head_only",
#         "epochs": 20,
#         "run_name": "run_0",
#         "batch_size": 8,
#         "learning_rate": 0.001,
#         "weight_decay": 0.01
#     },
#     "epoch": 0,
#     "intent": {
#         "accuracy": 0.7502,
#         "TURN_ON": {
#             "recall": 0.5686,
#             "precision": 0.8439,
#             "f1_score": 0.6794
#         },
#         "TURN_OFF": {
#             "recall": 0.8431,
#             "precision": 0.7021,
#             "f1_score": 0.7662
#         },
#         "CANCEL_SCHEDULE": {
#             "recall": 0.9867,
#             "precision": 1.0000,
#             "f1_score": 0.9933
#         },
#         "NO_ACTION": {
#             "recall": 0.7843,
#             "precision": 0.9302,
#             "f1_score": 0.8511
#         },
#         "QUERY_STATUS": {
#             "recall": 0.9939,
#             "precision": 0.7354,
#             "f1_score": 0.8454
#         },
#         "UNKNOWN": {
#             "recall": 0.5746,
#             "precision": 0.4074,
#             "f1_score": 0.4768
#         }
#     },
#     "tag": {
#         "sentence_accuracy": 0.9640,
#         "entity_level": {
#             "recall": 0.9835,
#             "precision": 0.9811,
#             "f1_score": 0.9823
#         }
#     },
#     "schedule": {
#         "duration": {
#             "recall": 0.9505,
#             "precision": 0.8398,
#             "f1_score": 0.8918
#         },
#         "delay": {
#             "recall": 0.8733,
#             "precision": 0.8578,
#             "f1_score": 0.8655
#         },
#         "start": {
#             "recall": 0.8341,
#             "precision": 0.6667,
#             "f1_score": 0.7410
#         },
#         "end": {
#             "recall": 0.5259,
#             "precision": 0.3631,
#             "f1_score": 0.4296
#         }
#     },
#     "validation_loss": {
#         "intent_loss": 0.7503,
#         "tag_loss": 0.0259,
#         "time_loss": 0.0577
#     }
# }

# 1. Công thức tính điểm của từng Head (tự bổ sung)
# Điểm càng cao thì Head càng tốt.
def scoreIntent(result: dict) -> float:
    intent = result["intent"]
    score = (
        2 * intent["TURN_ON"]["f1_score"] +
        2 * intent["TURN_OFF"]["f1_score"] +
        2 * intent["CANCEL_SCHEDULE"]["f1_score"] +
        1 * intent["NO_ACTION"]["f1_score"] +
        1 * intent["QUERY_STATUS"]["f1_score"] +
        2 * intent["UNKNOWN"]["f1_score"]
    ) / 10

    return score

def scoreTag(result: dict) -> float:

    sentence_accuracy = result["tag"]["sentence_accuracy"]
    f1_score = result["tag"]["entity_level"]["f1_score"]

    score = 0.7*sentence_accuracy + 0.3*f1_score

    return score

def scoreTime(result: dict) -> float:

    schedule = result["schedule"]

    score = (
        schedule["duration"]["f1_score"] +
        schedule["delay"]["f1_score"] +
        schedule["start"]["f1_score"] +
        schedule["end"]["f1_score"]
    ) / 4

    return score

# 2. ==================== HỖ TRỢ XUẤT CSV ====================

# Chuyển dictionary nhiều cấp thành dictionary một cấp
# Ví dụ:
# {
#     "intent": {
#         "TURN_ON": {
#             "f1_score": 0.95
#         }
#     }
# }
#
# Chuyển thành:
# {"intent.TURN_ON.f1_score": 0.95}
#
# Mỗi key sẽ tương ứng với một cột trong file CSV.

def flattenResult(data: dict, prefix: str = "") -> dict:

    row = {}
    for key, value in data.items():
        name = f"{prefix}.{key}" if prefix else key
        if isinstance(value, dict):
            row.update(flattenResult(value, name))
        else:
            row[name] = value

    return row



# 3. Duyệt từng Run, từng Epoch và chọn độc lập từng Head
def choice_best_heads():

    # B1. Khởi tạo điểm tốt nhất của từng Head
    best_scores = {
        "intent_head": float("-inf"),
        "tag_head": float("-inf"),
        "time_head": float("-inf")
    }

    # Lưu thông tin đầy đủ của phiên bản tốt nhất của từng Head
    best_heads = {}

    # Lưu toàn bộ kết quả của 140 phiên bản
    all_results = []

    # B2. Duyệt từng Run và từng Epoch
    for run in range(NUM_RUNS):
        for epoch in range(NUM_EPOCHS):

            run_path = RESULT_PATH/f"run_{run}"

            json_path = run_path/f"epoch_{epoch}.json"
            model_path = run_path/f"epoch_{epoch}.pt"

            # B2.1. Kiểm tra sự tồn tại của JSON và checkpoint
            if not json_path.is_file() or not model_path.is_file():
                raise FileNotFoundError(f"Thiếu JSON hoặc checkpoint: run_{run}/epoch_{epoch}")

            # B2.2. Đọc kết quả Validation
            with open(json_path, "r", encoding="utf-8") as f:
                result = json.load(f)

            # Kiểm tra thông tin Run và Epoch
            if result["epoch"] != epoch or result["config"]["run_name"] != f"run_{run}":
                raise ValueError(f"Run/Epoch trong JSON không khớp tên file: {json_path}")

            # B2.3. Tính điểm của từng Head
            scores = {
                "intent_head": scoreIntent(result),
                "tag_head": scoreTag(result),
                "time_head": scoreTime(result)
            }

            # Kiểm tra điểm có hợp lệ không
            for head, score in scores.items():
                if not math.isfinite(score):
                    raise ValueError(f"Điểm không hợp lệ: {head}, {json_path}")

            # B2.4. Lưu toàn bộ thông tin của phiên bản hiện tại
            # **result giúp giữ nguyên toàn bộ dữ liệu trong JSON:
            # config, epoch, intent, tag, schedule, validation_loss
            record = {
                "run": f"run_{run}",
                "epoch": epoch,
                "checkpoint_path": model_path.relative_to(BUILD_MODEL_PATH).as_posix(),
                "validation_path": json_path.relative_to(BUILD_MODEL_PATH).as_posix(),
                "scores": scores,
                **result
            }

            all_results.append(record)

            # B2.5. So sánh và chọn phiên bản tốt nhất của từng Head
            # Ba Head được lựa chọn hoàn toàn độc lập với nhau
            for head, score in scores.items():
                if score > best_scores[head]:
                    best_scores[head] = score
                    best_heads[head] = {
                        "score": score,
                        **record
                    }

    # B3. Lưu thông tin của ba Head tốt nhất vào best_heads.json
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(best_heads, f, ensure_ascii=False, indent=4)

    # B4. Tạo bảng thống kê toàn bộ 140 phiên bản
    rows = []

    for record in all_results:

        # Chuyển dictionary nhiều cấp thành một dòng CSV
        row = flattenResult(record)

        # Đánh dấu phiên bản được lựa chọn cho từng Head
        # 1: Được chọn
        # 0: Không được chọn
        for head, best in best_heads.items():
            row[f"selected.{head}"] = int(record["checkpoint_path"] == best["checkpoint_path"])

        rows.append(row)

    # B5. Lấy danh sách tên tất cả các cột
    fieldnames = list(dict.fromkeys(key for row in rows for key in row))

    # B6. Lưu toàn bộ bảng vào file CSV
    with open(CSV_PATH, "w", encoding="utf-8-sig", newline="") as f:

        writer = csv.DictWriter(f, fieldnames=fieldnames)

        writer.writeheader()
        writer.writerows(rows)

    # B7. In kết quả lựa chọn
    print("========== KẾT QUẢ LỰA CHỌN ==========")

    for head, best in best_heads.items():

        print(f"Head: {head}")
        print(f"    Run: {best['run']}")
        print(f"    Epoch: {best['epoch']}")
        print(f"    Score: {best['score']:.6f}")
        print(f"    Checkpoint: {best['checkpoint_path']}")

    print(f"Đã lưu cấu hình: {CONFIG_PATH}")
    print(f"Đã lưu bảng {len(rows)} phiên bản: {CSV_PATH}")


if __name__ == "__main__":
    choice_best_heads()
# choice_best_heads sinh ra: best_heads.json
# {
#     "intent_head": {
#         "score": 0.9521,
#         "run": "run_2",
#         "epoch": 15,
#         "checkpoint_path": "trainingPipeline/result/run_2/epoch_15.pt",
#         "validation_path": "trainingPipeline/result/run_2/epoch_15.json",
#         "config": {
#             "batch_size": 8,
#             "learning_rate": 0.002,
#             "weight_decay": 0.01,
#             "epochs": 20,
#             "run_name": "run_2"
#         },
#         "scores": {
#             "intent_head": 0.9521,
#             "tag_head": 0.9872,
#             "time_head": 0.9321
#         },
#         "intent": {},
#         "tag": {},
#         "schedule": {},
#         "validation_loss": {}
#     },
#     "tag_head": {
#         "score": 0.9921,
#         "run": "run_5",
#         "epoch": 12,
#         "checkpoint_path": "trainingPipeline/result/run_5/epoch_12.pt",
#         "validation_path": "trainingPipeline/result/run_5/epoch_12.json",
#         "config": {},
#         "scores": {},
#         "intent": {},
#         "tag": {},
#         "schedule": {},
#         "validation_loss": {}
#     },
#     "time_head": {
#         "score": 0.9632,
#         "run": "run_1",
#         "epoch": 19,
#         "checkpoint_path": "trainingPipeline/result/run_1/epoch_19.pt",
#         "validation_path": "trainingPipeline/result/run_1/epoch_19.json",
#         "config": {},
#         "scores": {},
#         "intent": {},
#         "tag": {},
#         "schedule": {},
#         "validation_loss": {}
#     }
# }

# và all_results.csv
# Run	Epoch	Intent Score	Tag Score	Time Score
# run_0	0	0.7592	0.9704	0.7320
# run_0	1	0.8251	0.9802	0.8325
# run_0	2	0.8625	0.9854	0.8712
# ...	...	...	...	...
# run_6	19	0.9512	0.9921	0.9632