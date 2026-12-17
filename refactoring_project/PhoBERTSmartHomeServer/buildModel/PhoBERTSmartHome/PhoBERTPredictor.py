# sau khi có model rồi thì đây là lớp chính của dự án này

from .model import PhoBERTSmartHome
import torch 
from .processors.vncorenlpCustom import VnCoreNLPCustom
from .processors.phobertTokenizerCustom import PhoBERTTokenizerCustom
from .processors.combineSubword import CombineSubword
from pathlib import Path
import json

class PhoBERTSmartHomePredictor:
    # 1. cần có vncorenlp ( đã custom )
    # 2. bộ tokenizer của phobert (đã custom )
    # 3. load model đã thêm 3 head và đã trained 
    # 4. ghép từ 
    # 5. device (cpu, cuda) - phụ
    # nhiệm vụ là xây dựng hàm dự đoán và khởi tạo toàn bộ mô hình

    def __init__(self):

        model_path = Path(__file__).resolve() # ----TODO-----

        self.segmentor = VnCoreNLPCustom()

        self.tokenizer = PhoBERTTokenizerCustom()

        self.PhoBERTSmartHomeModel = PhoBERTSmartHome()

        self.combineSubword = CombineSubword()

        self.device = torch.device("cpu")
        if torch.cuda.is_available():
            self.device = torch.device("cuda")

        # load trọng số vào 3 head (encoder ko cần load, có sẵn khi khởi tạo rồi)

        # # lấy ra path chứa trọng số tốt nhất
        # parent_best_head_path = Path(__file__).resolve().parents[1]
        # config_best_head_path = parent_best_head_path/"choice_and_test"/"best_heads.json"

        # with open(file=config_best_head_path, mode="r", encoding="utf-8") as f:
        #     best_heads = json.load(f)

        # intent_best_path = parent_best_head_path/best_heads["intent_head"]["checkpoint_path"]
        # tag_best_path = parent_best_head_path/best_heads["tag_head"]["checkpoint_path"]
        # time_best_path = parent_best_head_path/best_heads["time_head"]["checkpoint_path"]

        #  # đọc checkpoint chứa trọng số tốt nhất của từng Head
        # intent_checkpoint = torch.load(intent_best_path, map_location="cpu", weights_only=True)
        # tag_checkpoint = torch.load(tag_best_path, map_location="cpu", weights_only=True)
        # time_checkpoint = torch.load(time_best_path, map_location="cpu", weights_only=True)

        # # nạp trọng số riêng biệt cho từng Head
        # self.PhoBERTSmartHomeModel.intent_head.load_state_dict(intent_checkpoint["intent_head"])
        # self.PhoBERTSmartHomeModel.tag_head.load_state_dict(tag_checkpoint["tag_head"])
        # self.PhoBERTSmartHomeModel.time_head.load_state_dict(time_checkpoint["time_head"])
        
        # # tiện chuyển model sang cpu hoặc cuda, sau đó chuyển nó sang eval()
        # self.PhoBERTSmartHomeModel.to(self.device)
        # self.PhoBERTSmartHomeModel.eval()
        # Load trọng số của lần training cũ

        project_path = Path(__file__).resolve().parents[1]
        final_model_path = project_path/"final_model"

        print("Project path:", project_path)
        print("Final model path:", final_model_path)
        print("Intent tồn tại:", (final_model_path/"intent.pt").is_file())
        print("Tag tồn tại:", (final_model_path/"tag.pt").is_file())
        print("Time tồn tại:", (final_model_path/"time.pt").is_file())

        intent_checkpoint = torch.load(final_model_path/"intent.pt", map_location="cpu", weights_only=True)
        tag_checkpoint = torch.load(final_model_path/"tag.pt", map_location="cpu", weights_only=True)
        time_checkpoint = torch.load(final_model_path/"time.pt", map_location="cpu", weights_only=True)

        # Nạp trọng số vào 3 Head
        self.PhoBERTSmartHomeModel.intent_head.load_state_dict(intent_checkpoint)
        self.PhoBERTSmartHomeModel.tag_head.load_state_dict(tag_checkpoint)
        self.PhoBERTSmartHomeModel.time_head.load_state_dict(time_checkpoint)

        # Chuyển model sang device và chế độ inference
        self.PhoBERTSmartHomeModel.to(self.device)
        self.PhoBERTSmartHomeModel.eval()

        print("Đã load thành công bộ trọng số cũ")

    # hàm chính, predict
    def predict(self, natural_text: str):
        if natural_text is None or natural_text.strip() == "":
            return

        # B1 gọi segment thu được natural_text_segmented
        # B2 gọi tokenizer để đánh dấu id và tách thành các token, thu được input_ids và mask_attention
        # B3 gọi model.forward thu được logis của 3 head
        # B4 mỗi logits của mỗi head thì ném qua hàm gán label
        #    trong đây thực hiện 

        x_b1 = self.segmentor.segment(natural_text=natural_text)
        x_b2 = self.tokenizer.tokenize(x_b1)

        # Kiểm tra độ dài đầu vào
        if len(x_b2.input_ids) > 256:
            raise ValueError("Câu lệnh vượt quá giới hạn 256 token")

        # Chuyển list thành Tensor và bổ sung chiều Batch
        input_ids = torch.tensor([x_b2.input_ids], dtype=torch.long, device=self.device)
        attention_mask = torch.tensor([x_b2.attention_mask], dtype=torch.long, device=self.device)

        # Forward
        with torch.no_grad():
            x_b3 = self.PhoBERTSmartHomeModel(batch_input_ids=input_ids, batch_attention_mask=attention_mask)

        # x_b3 = {
        #             "intent_logits": intent_logits,
        #             "tag_logits": tag_logits,
        #             "time_logits": time_logits
        #         }
        # B4. Lấy ID của các nhãn dự đoán
        intent_class = self.combineSubword.getIntentClasses(x_b3["intent_logits"])
        tag_classes = self.combineSubword.getTagsClasses(x_b3["tag_logits"])
        time_classes = self.combineSubword.getScheduleClasses(x_b3["time_logits"])

        # B5. Trích xuất Intent, Tag và Time
        intent = self.combineSubword.getLabelIntent(intent_class)

        word_ids = x_b2.word_ids
        words = [word.value for word in x_b1.list_segmented_word]

        tags = self.combineSubword.extractTag(word_ids, words, tag_classes)
        times = self.combineSubword.extractTime(word_ids, words, time_classes)

        # B6. Trả về kết quả
        return {
            "intent": intent,
            "tags": tags,
            "times": times
        }
        




        

        

        
    
