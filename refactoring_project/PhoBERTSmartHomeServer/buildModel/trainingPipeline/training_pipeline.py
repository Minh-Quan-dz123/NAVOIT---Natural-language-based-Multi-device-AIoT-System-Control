from .config_training import CONFIG_TRAINING, Batch_size, Learning_rate, Weight_decay, NUM_RUNS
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
from ..PhoBERTSmartHome.processors.phobertTokenizerCustom import TokenizedText, PhoBERTTokenizerCustom
import json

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
    dataLoaderSmartHome_validate = DataLoaderSmartHome(dataset=dataset_validate, batch_size=1, shuffle=False)
    # dataLoaderSmartHome_test = DataLoaderSmartHome(dataset=dataset_test, batch_size=1, shuffle=False)

    combineSubword = CombineSubword() # giai đoạn validate cần
    phoBERTTokenizerCustom = PhoBERTTokenizerCustom()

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

    # B5. ==================chạy training và validation qua từng epoch ==========================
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
        
        # B5.9 =================================validate =========================================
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
        # ---- với intent ----
        intent_label_arr: list[int] = [0]*6 
        true_predicted_label_arr: list[int] = [0]*6 # số nhãn dự đoán đúng (tính recall)
        predicted_label_arr: list[int] = [0]*6 # số nhãn X được dự đoán bởi model (tính precision)

        count: list[int] = [0]*6 # tính accuracy: 
        true_count:list[int] = [0]*6

        # ---- với tag ---- (áp dụng cho cả time)
        # Chiến lược đánh giá Tag Head gồm hai cấp độ:
        # - Sentence-level: Sử dụng Accuracy để đánh giá tỷ lệ câu được trích xuất đúng và đủ 
        # toàn bộ Tag, không thừa, không thiếu.
        # - Entity-level: Sử dụng Precision, Recall và F1-score để đánh giá khả năng 
        # trích xuất chính xác từng Tag trên toàn bộ tập validation. Các Tag được đối chiếu dựa
        # trên vị trí xuất hiện trong câu.
        count_sentence = 0
        true_predicted_count_sentence =0

        total_tag = 0
        total_true_predicted_tag = 0
        total_predicted_tag = 0

        total_time : list [int] = [0]*4
        total_true_predicted_time : list [int] = [0]*4
        total_predicted_time : list [int] = [0]*4
        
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
                time_labels = batch["time_labels"].to(device) # tag_labels = tensor([0, 0, 1, 1, -100, -100, 0, 0, 0, 0])
                word_ids = batch["word_ids"]

                outputs = model.forward(batch_input_ids=input_ids, batch_attention_mask=attention_mask)

                intent_loss = intent_loss_function(outputs["intent_logits"], intent_labels)
                tag_loss = tag_loss_function(outputs["tag_logits"].transpose(1,2), tag_labels)
                time_loss = time_loss_function(outputs["time_logits"].transpose(1,2), time_labels)

                
                # b4 tính loss
                intent_loss_total += intent_loss.item()
                tag_loss_total += tag_loss.item()
                time_loss_total += time_loss.item()


                # ----- b5-intent  for từng câu để tính điểm -------
                # lấy ra đáp án dự đoán  
                intent_logits = outputs["intent_logits"]

                for i in range(len(intent_logits)):
                    sentence_logits = intent_logits[i]
                    predicted_id_label = sentence_logits.argmax().item()
                    id_label = intent_labels[i].item()

                    count[id_label] += 1
                    intent_label_arr[id_label] += 1
                    predicted_label_arr[predicted_id_label] += 1

                    if predicted_id_label == id_label:
                        true_predicted_label_arr[id_label] += 1
                        true_count[id_label] += 1
                        continue

                # ---- b6 - tag  for từng câu để tính điểm --------------
                # lấy ra đáp án đúng
                
                # tag_logits.shape = (batch_size, sequence_length, num_labels)
                # dim dương:            0              1              2
                # dim âm:              -3             -2             -1
                                                
                tag_logits = outputs["tag_logits"]

                for i in range(len(tag_logits)): # duyệt theo batch
                    # trong 1 batch - 1 câu (tag_logits[i]) # 1 câu
                
                    predicted_tag_labels = tag_logits[i].argmax(dim=-1).tolist()

                    # giờ muốn kiểm tra 2 đáp giống nhau ko thì phải so sánh kết quả dạng [[2], [5,6], [9,10,11]] trích xuất từ
                    # tag_labels và predicted_tag_labels
                    predicted_result = combineSubword.extractTagNoString(
                        word_ids=word_ids[i],
                        classes_x=predicted_tag_labels
                    )  # ví dụ [[3, 4, 5], [7, 8], [10], [11], [12]]

                    # tiếp theo là từ tag_labels tensor([-100, 0, 1, 1, -100, -100, 0, 0, 0, -100]) và input_ids[i]
                    real_result = combineSubword.extractTagNoString(
                        word_ids=word_ids[i],
                        classes_x=tag_labels[i].tolist()
                    )  # ví dụ [[3, 4, 5], [7, 8], [10], [11], [12]]

                    # 1. level câu
                    count_sentence +=1
                    if predicted_result == real_result:
                        true_predicted_count_sentence+=1

                    # 2. level Entity của tag
                    total_tag += len(real_result)
                    total_predicted_tag += len(predicted_result)

                    for entity in predicted_result:
                        if entity in real_result:
                            total_true_predicted_tag += 1

                # ---- b7 - time,  for từng câu để tính điểm --------------
                # chấm điểm theo từng loại schedule
                time_logits = outputs["time_logits"]

                for i in range(len(time_logits)): # duyệt theo batch
                    # trong 1 batch - 1 câu (time_logits[i]) # 1 câu
                
                    predicted_time_labels = time_logits[i].argmax(dim=-1).tolist()

                    # giờ muốn kiểm tra 2 đáp giống nhau ko thì phải so sánh kết quả dạng [[2], [5,6], [9,10,11]] trích xuất từ
                    # tag_labels và predicted_tag_labels
                    predicted_result = combineSubword.extractTimeNoString(
                        word_ids=word_ids[i],
                        classes_x=predicted_time_labels
                    )  # ví dụ {
                    #     "result2": [[[3, 3], [4, 4], [5, 4]], [[7, 1], [8, 2]], [[10, 2]], [[11, 3]], [[12, 2]]],
                    #     
                    # } 

                    # tiếp theo là từ tag_labels tensor([-100, 0, 1, 1, -100, -100, 0, 0, 0, -100]) và input_ids[i]
                    real_result = combineSubword.extractTimeNoString(
                        word_ids=word_ids[i],
                        classes_x=time_labels[i].tolist()
                    )  
                    # ví dụ {
                    #     "result2": [[[3, 3], [4, 4], [5, 4]], [[7, 1], [8, 2]], [[10, 2]], [[11, 3]], [[12, 2]]],
                    #     
                    # } 

                    # bắt đầu chấm điểm
                    for entity in predicted_result:
                        if entity in real_result:
                            if entity[0][1] in [1, 2]:
                                total_true_predicted_time[0] +=1
                            if entity[0][1] in [3, 4]:
                                total_true_predicted_time[1] +=1
                            if entity[0][1] in [5, 6]:
                                total_true_predicted_time[2] +=1
                            if entity[0][1] in [7, 8]:
                                total_true_predicted_time[3] +=1
                        # tổng dựa đoán của model
                        if entity[0][1] in [1, 2]:
                            total_predicted_time[0] +=1
                        if entity[0][1] in [3, 4]:
                            total_predicted_time[1] +=1
                        if entity[0][1] in [5, 6]:
                            total_predicted_time[2] +=1
                        if entity[0][1] in [7, 8]:
                            total_predicted_time[3] +=1

                    for entity in real_result:
                        if entity[0][1] in [1, 2]:
                            total_time[0] +=1
                        if entity[0][1] in [3, 4]:
                            total_time[1] +=1
                        if entity[0][1] in [5, 6]:
                            total_time[2] +=1
                        if entity[0][1] in [7, 8]:
                            total_time[3] +=1
                        
        # ----sau 1 epoch thì in ra điểm  và lưu    ----
        validation_result = {
            "config": config,
            "epoch": epoch,
            "intent": {},
            "tag": {},
            "schedule": {},
            "validation_loss": {}
        }

        print(f"2. Các chỉ số đánh giá của mỗi label trong Intent:")    
        # Accuracy tổng thể
        accuracy = sum(true_count)/sum(count) if sum(count) > 0 else 0
        print(f"    - Accuracy tổng thể: {accuracy:.4f}")

        # lưu 
        validation_result["intent"]["accuracy"] = accuracy

        for i in range(6):
            recall = true_predicted_label_arr[i]/intent_label_arr[i] if intent_label_arr[i] > 0 else 0
            precision = true_predicted_label_arr[i]/predicted_label_arr[i] if predicted_label_arr[i] > 0 else 0
            f1_core = 2*recall*precision/(recall+precision) if recall+precision > 0 else 0

            # lưu
            validation_result["intent"][combineSubword.getLabelIntent(i)] = {
                "recall": recall,
                "precision": precision,
                "f1_score": f1_core
            }
            
            print(f" 2.{i}. Với nhãn {combineSubword.getLabelIntent(i)}:")
            print(f"    - Recall    : {recall:.4f}")
            print(f"    - Precision : {precision:.4f}")
            print(f"    - F1_core   : {f1_core :.4f}")


        print(f"3. Các chỉ số đánh giá của cả câu")    
        accuracy = true_predicted_count_sentence/count_sentence if count_sentence > 0 else 0
        print(f"    - Tỉ lệ đúng cả câu: {accuracy:.4f}")
        # lưu
        validation_result["tag"]["sentence_accuracy"] = accuracy

        print(f"4. Các chỉ số đánh giá của Tag - Entity Level")    
        recall = total_true_predicted_tag/total_tag     if total_tag  > 0 else 0
        precision = total_true_predicted_tag/total_predicted_tag if total_predicted_tag > 0 else 0
        f1_core = 2*recall*precision/(recall+precision) if recall+precision > 0 else 0

        # lưu
        validation_result["tag"]["entity_level"] = {
            "recall": recall,
            "precision": precision,
            "f1_score": f1_core
        }
        
        print(f"    - Recall    : {recall:.4f}")
        print(f"    - Precision : {precision:.4f}")
        print(f"    - F1_core   : {f1_core :.4f}")

        print(f"5. Các chỉ số đánh giá của Schedule - Entity Level")    
        print(f" Lần lượt là Duration, Delay, Start, End")

        for i in range(4): # 0,1,2,3
            
            recall = total_true_predicted_time[i]/total_time[i]     if total_time[i]> 0 else 0
            precision = total_true_predicted_time[i]/total_predicted_time[i] if total_predicted_time[i] > 0 else 0
            f1_core = 2*recall*precision/(recall+precision) if recall+precision > 0 else 0

            validation_result["schedule"][["duration", "delay", "start", "end"][i]] = {
                "recall": recall,
                "precision": precision,
                "f1_score": f1_core
            }
            
            print(f"    - Recall    : {recall:.4f}")
            print(f"    - Precision : {precision:.4f}")
            print(f"    - F1_core   : {f1_core :.4f}")


        # tính thông số loss
        num_batch = len(dataLoaderSmartHome_validate)

        aver_for_batch_intent_loss = intent_loss_total/num_batch
        aver_for_batch_tag_loss =  tag_loss_total/num_batch
        aver_for_batch_time_loss = time_loss_total/num_batch

        # lưu 
        validation_result["validation_loss"] = {
            "intent_loss": aver_for_batch_intent_loss,
            "tag_loss": aver_for_batch_tag_loss,
            "time_loss": aver_for_batch_time_loss
        }
    
        print(f"6. loss trung bình theo {num_batch} batch khi VALIDATE:")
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
        # torch.save(model.state_dict(), RESULT_PATH/f"epoch_{epoch}.pt")
        torch.save({
            "intent_head": model.intent_head.state_dict(),
            "tag_head": model.tag_head.state_dict(),
            "time_head": model.time_head.state_dict()
        }, RESULT_PATH/f"epoch_{epoch}.pt")
        # Nếu lưu model mà file đã tồn tại thì torch.save() sẽ ghi đè file cũ bằng file mới, không báo lỗi và không tự tạo bản sao.


        # B7. Lưu kết quả Validation
        with open(RESULT_PATH/f"epoch_{epoch}.json", "w", encoding="utf-8") as f:
            json.dump(validation_result, f, ensure_ascii=False, indent=4)

   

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