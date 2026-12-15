from config_training import CONFIG_TRAINING, Batch_size, Learning_rate, Weight_decay, NUM_RUNS
import random
import numpy as np
import torch
import torch.nn as nn
from torch.optim import AdamW

from ..PhoBERTSmartHome.model import PhoBERTSmartHome
from .dataloader import DataLoaderSmartHome
from .dataset import DatasetSmartHome

from pathlib import Path
from tqdm.auto import tqdm
from ..PhoBERTSmartHome.processors.combineSubword import CombineSubword

# 1. Huấn luyện 1 run 
def train_one_run(config):
    # B1. setup seed và device
    random.seed(config["seed"])
    np.random.seed(config["seed"])
    torch.manual_seed(config["seed"])

    device = torch.device(config["device"])

    # B2. khởi tạo Dataset và DataLoader

    dataset_train = DatasetSmartHome("train")
    dataset_validate = DatasetSmartHome("validate")
    # dataset_test = DatasetSmartHome("test")

    dataLoaderSmartHome_train = DataLoaderSmartHome(dataset=dataset_train, batch_size=config["batch_size"])
    dataLoaderSmartHome_validate = DataLoaderSmartHome(dataset=dataset_validate, batch_size=config["batch_size"], shuffle=False)
    # dataLoaderSmartHome_test = DataLoaderSmartHome(dataset=dataset_test, batch_size=config["batch_size"])

    combineSubword = CombineSubword() # giai đoạn validate cần

    # B3. khởi tạo model và thiết lập chế độ training
    model = PhoBERTSmartHome()
    model.to(config["device"])
    model.train()


    # B4. khởi tạo hàm tính loss và gradient descen
    intent_loss_function = nn.CrossEntropyLoss()
    tag_loss_function = nn.CrossEntropyLoss(ignore_index=-100)
    time_loss_function = nn.CrossEntropyLoss(ignore_index=-100)

    optimizer = AdamW(model.parameters(), lr=config["learning_rate"], weight_decay=config["weight_decay"])
    # - model.parameters(): Lấy toàn bộ tham số của model.
    # - lr: Tốc độ học.
    # - weight_decay: Hệ số suy giảm trọng số.

    # in ra cấu hình
    print("Đã lấy cấu hình thành công")
    print(f"Batch size    : {config['batch_size']}")
    print(f"Learning rate : {config['learning_rate']}")
    print(f"Weight decay  : {config['weight_decay']}")
    print(f"--- Bắt đầu train ---")

    # B5. chạy training và validation qua từng epoch
    for epoch in range(config["epochs"]):
        # 5.1. chuyến model sang chế độ train
        model.train()

        # 5.2. khởi tạo tổng loss (phụ)
        intent_loss_total = 0.0
        tag_loss_total = 0.0
        time_loss_total = 0.0

        # 5.2,5 --- phụ --- thêm thanh tiến trình
        progress_bar = tqdm(dataLoaderSmartHome_train, desc=f"Epoch {epoch+1}/{config['epochs']}", unit="batch", dynamic_ncols=True)
        
        # 5.3. for batch in dataloader
        for batch in progress_bar:
            # 5.4. gọi hàm đẩy dữ liệu lên device
            input_ids = batch["input_ids"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            intent_labels = batch["intent_label"].to(device)
            tag_labels = batch["tag_labels"].to(device)
            time_labels = batch["time_labels"].to(device)

            # 5.5. xóa grad cũ
            optimizer.zero_grad()

            # 5.6. forward và gọi hàm tính loss
            outputs = model.forward(batch_input_ids=input_ids, batch_attention_mask=attention_mask)

            intent_loss = intent_loss_function(outputs["intent_logits"], intent_labels)
            tag_loss = tag_loss_function(outputs["tag_logits"].transpose(1,2), tag_labels)
            time_loss = time_loss_function(outputs["time_logits"].transpose(1, 2), time_labels)
            # về train for
            # tag_logits.shape  # [8, 20, 3]
            # tag_logits = tag_logits.transpose(1, 2)
            # tag_logits.shape  # [8, 3, 20]

            # 5.7. gọi backward() để tính gradient  lan truyền ngược
            intent_loss.backward()
            tag_loss.backward()
            time_loss.backward()

            # 5.8. gọi hàm cập nhật trọng số -             optimizer.step()
            optimizer.step()

            # 5.9. cập nhật tổng loss (phụ)
            intent_loss_total += intent_loss.item()
            tag_loss_total += tag_loss.item()
            time_loss_total += time_loss.item()

        # B5.8. Tính Loss trung bình theo batch của 1 epoch     
        num_batch = len(dataLoaderSmartHome_train)

        aver_for_batch_intent_loss = intent_loss_total/num_batch
        aver_for_batch_tag_loss =  tag_loss_total/num_batch
        aver_for_batch_time_loss = time_loss_total/num_batch

        # in ra lần 1
        print(f"----Epoch {epoch+1}/{config['epochs']}----")
        print(f"1. Loss trung bình theo {num_batch} batch khi TRAIN:")
        print(f"    Intent Loss: {aver_for_batch_intent_loss:.4f}")
        print(f"    Tag Loss: {aver_for_batch_tag_loss:.4f}")
        print(f"    Time Loss: {aver_for_batch_time_loss:.4f}")
        
        # B5.9 - validate
        # chuyển sang eval()
        model.eval()

        # cần thống kê
        # 1. loss trung bình của mỗi 1 lần inference của mỗi head
        # 2. chỉ số accurance, precision, recall và f1 của
        #  2.1 với intent là từng nhãn
        #  2.2. với tag head và time head là của từng entity
        
        # 5.10. do pytorch khi train mặc định gọi đạo hàm và lưu các kết quả 
        # trung gian nên ko cần with gì, còn khi interface cứ chạy xong 1 lần 
        # thì tự động nó bật lên nên ta phải cho nó no_grad() liên tục

        # khởi tạo tổng loss (phụ)
        intent_loss_total = 0.0
        tag_loss_total = 0.0
        time_loss_total = 0.0

        # - recall với  1 nhãn X là : tổng số lần model dự đoán  đúng nhãn X (gọi là y) chia cho 
        # tổng trường hợp thực thế của X, tức là y/count(X) hả còn 
        # - precision là model dự đoán nhãn X là : y lần, nhưng chỉ đúng z lần, tức là precision = z/y 
        # - f1_core = 2recall.precsion/(recall+ precision)

        # khởi tạo các chỉ số
        # với intent
        # số nhãn thực thế
        intent_label_arr: list[int] = [0]*6 

        # số nhãn dự đoán đúng (tính recall)
        true_predicted_label_arr: list[int] = [0]*6

        # số nhãn X được dự đoán bởi model (tính precision)
        predicted_label_arr: list[int] = [0]*6

        # tính accuracy: 
        count: list[int] = [0]*6
        true_count:list[int] = [0]*6

        print(f"Bắt đầu quá trình validate")
        with torch.no_grad():

            for batch in dataLoaderSmartHome_validate:
                # b1. đẩy dữ liệu lên device
                # b2. forward
                # b3. tính loss
                input_ids = batch["input_ids"].to(device)
                attention_mask = batch["attention_mask"].to(device)
                intent_labels = batch["intent_label"].to(device)
                tag_labels = batch["tag_labels"].to(device)
                time_labels = batch["time_labels"].to(device)

                outputs = model.forward(batch_input_ids=input_ids, batch_attention_mask=attention_mask)

                intent_loss = intent_loss_function(outputs["intent_logits"], intent_labels)
                tag_loss = tag_loss_function(outputs["tag_logits"].transpose(1,2), tag_labels)
                time_loss = time_loss_function(outputs["time_logits"].transpose(1,2), time_labels)

                
                # b4 tính loss
                intent_loss_total += intent_loss.item()
                tag_loss_total += tag_loss.item()
                time_loss_total += time_loss.item()


                # b5. for từng câu để tính điểm
                intent_logits = outputs["intent_logits"]
                for i in range(len(intent_logits)):
                    count +=1
                    sentence_logits = intent_logits[i]           # 6 logits của câu thứ i
                    predicted_id_label = sentence_logits.argmax().item()  # ID nhãn dự đoán
                    id_label = intent_labels[i].item()      # ID nhãn thực tế

                    intent_label_arr[id_label] +=1
                    predicted_label_arr[predicted_id_label] += 1

                    if(predicted_id_label == id_label):
                        true_predicted_label_arr[id_label]+=1
                        true_count+=1
                        continue

        # sau 1 epoch thì in ra điểm    
        print(f"2. Các chỉ số đánh giá của mỗi label trong Intent:")    
        for i in range(6):
            accuracy = true_count[i]/count[i]     if count > 0 else 0
            recall = true_predicted_label_arr[i]/intent_label_arr[i] if intent_label_arr[i] > 0 else 0
            precision = true_predicted_label_arr[i]/predicted_label_arr[i] if predicted_label_arr[i] > 0 else 0
            f1_core = 2*recall*precision/(recall+precision) if recall+precision > 0 else 0
            
            print(f" 2.1. Với nhãn {combineSubword.getLabelIntent(i)}:")
            print(f"    - Accuracy  : {accuracy:.4f}")
            print(f"    - Recall    : {recall:.4f}")
            print(f"    - Precision : {precision:.4f}")
            print(f"    - F1_core   : {f1_core :.4f}")

        # tính thông số loss
        num_batch = len(dataLoaderSmartHome_train)

        aver_for_batch_intent_loss = intent_loss_total/num_batch
        aver_for_batch_tag_loss =  tag_loss_total/num_batch
        aver_for_batch_time_loss = time_loss_total/num_batch
    
        print(f"2. loss trung bình theo {config["batch_size"]} batch khi VALIDATE:")
        print(f"    Intent Loss: {aver_for_batch_intent_loss:.4f}")
        print(f"    Tag Loss: {aver_for_batch_tag_loss:.4f}")
        print(f"    Time Loss: {aver_for_batch_time_loss:.4f}")


        # B6. lưu model và kết quả training bằng hàm torch.save()
        # - Tham số 1 – model.state_dict(): Đối tượng cần lưu, ở đây là dictionary chứa toàn bộ trọng số, bias và buffer của model
        # - Tham số 2 – RESULT_PATH/f"epoch_{epoch+1:03d}.pt": Đường dẫn tới file cần lưu
        RESULT_PATH  = Path(__file__).resolve().parents[0]/"result"/f"{config["run_name"]}"
        RESULT_PATH.mkdir(parents=True, exist_ok=True)
        # - parents=True: Tự động tạo tất cả thư mục cha còn thiếu
        # - exist_ok=True: Nếu thư mục đã tồn tại thì bỏ qua, không báo lỗi, không xóa dữ liệu bên trong
        torch.save(model.state_dict(), RESULT_PATH/f"epoch_{epoch}.pt")
        # Nếu lưu model mà file đã tồn tại thì torch.save() sẽ ghi đè file cũ bằng file mới, không báo lỗi và không tự tạo bản sao.


    # B7. giải phóng tài nguyên
    

# 2. training pipeline
def training_pipeline():
    for i in range(NUM_RUNS):

        # b1. lấy cấu hình cho run i
        config = CONFIG_TRAINING.copy()

        config["run_name"] = f"run_{i}"
        config["batch_size"] = Batch_size[i]
        config["learning_rate"] = Learning_rate[i]
        config["weight_decay"] = Weight_decay[i]

        # b2. hiểu thị cấu hình 
        print("="*60)
        print(f"TRAINING RUN {i+1}/{NUM_RUNS}")
        for key, value in config.items():
            print(f"{key}: {value}")

        # b3. tiến hành huấn luyện
        train_one_run(config)

        print(f" Completed {config['run_name']}")

    print("=" * 60)
    print(f"TRAINING {NUM_RUNS} THÀNH CÔNG\n")


if __name__ == "__main__":
    training_pipeline()