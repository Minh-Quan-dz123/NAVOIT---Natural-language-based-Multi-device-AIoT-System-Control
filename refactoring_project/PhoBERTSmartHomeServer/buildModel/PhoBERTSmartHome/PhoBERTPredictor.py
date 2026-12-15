# sau khi có model rồi thì đây là lớp chính của dự án này

from transformers import AutoTokenizer
from .model import PhoBERTSmartHome
import torch 
from .processors.vncorenlpCustom import VnCoreNLPCustom
from .processors.phobertTokenizerCustom import PhoBERTTokenizerCustom
from .processors.combineSubword import CombineSubword

class PhoBERTSmartHomePredictor:
    # 1. cần có vncorenlp ( đã custom )
    # 2. bộ tokenizer của phobert (đã custom )
    # 3. model đã thêm 3 head và đã trained
    # 4. ghép từ 
    # 5. device (cpu, cuda) - phụ
    # nhiệm vụ là xây dựng hàm dự đoán và khởi tạo toàn bộ mô hình

    def __init__(self):

        self.segmentor = VnCoreNLPCustom()

        self.tokenizer = PhoBERTTokenizerCustom()

        self.PhoBERTSmartHomeModel = PhoBERTSmartHome()

        self.combineSubword = CombineSubword()

        self.device = torch.device("cpu")
        if torch.cuda.is_available():
            self.device = torch.device("cuda")

        # tiện chuyển model sang cpu hoặc cuda, sau đó chuyển nó sang eval()
        self.PhoBERTSmartHomeModel.to(self.device)
        self.PhoBERTSmartHomeModel.eval()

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
        tags = self.combineSubword.extractTag(x_b2, tag_classes)
        times = self.combineSubword.extractTime(x_b2, time_classes)

        # B6. Trả về kết quả
        return {
            "intent": intent,
            "tags": tags,
            "times": times
        }
        




        

        

        
    
