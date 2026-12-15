from torch import nn
from transformers import AutoModel # có nhiệm vụ tự động xác định và khởi tạo kiến trúc mạng Neural phù hợp với Model được chỉ định.


import json
from pathlib import Path
# lấy số lượng các label của từng head
buildModelPath= Path(__file__).resolve().parents[1]
labelPath = buildModelPath/"configLabel"/"label_maps.json"

with open(file=labelPath, mode="r", encoding="utf-8") as f:
    label_map_object = json.load(f)

# self.encoder.config.hidden_size             # Số chiều biểu diễn Token: 768
# self.encoder.config.vocab_size              # Kích thước bảng từ vựng
# self.encoder.config.num_hidden_layers       # Số lớp Transformer: 12
# self.encoder.config.num_attention_heads     # Số Attention Head mỗi lớp: 12
# self.encoder.config.max_position_embeddings # Kích thước bảng Position Embedding
# self.encoder.config.intermediate_size       # Kích thước lớp Feed Forward trung gian: 3072
# self.encoder.config.hidden_dropout_prob     # Tỷ lệ Dropout
# self.encoder.config.model_type              # Loại kiến trúc: roberta

# add_pooling_layer=False	Không khởi tạo lớp Pooler của PhoBERT - giảm thiểu thông tin ko cần thiết
# nn.Dropout(p=0.1)	        Khởi tạo lớp Dropout với xác suất 10%, cần gọi trong forward() mới có tác dụng
# requires_grad_(False)	    Không tính gradient cho các tham số Encoder
# eval()	                Chuyển Encoder sang chế độ đánh giá, tắt Dropout

class PhoBERTSmartHome(nn.Module):
    # class này chứa kiến trúc của phobert encode và 3 head
    # do đó cần load encoder vào, sau đó tạo 3 head

    def __init__(self):
        super().__init__()

        # khi khởi tạo instance, tự động lấy ra phobert encode để nạp kiến trúc và trọng số vào 
        # 1. encoder
        self.encoder = AutoModel.from_pretrained("vinai/phobert-base-v2", local_files_only=True, add_pooling_layer=False)

        # đánh dấu ko tính gradient và ở chế độ eval
        self.encoder.requires_grad_(False)
        self.encoder.eval()

        # 2. khởi tạo 3 head = torch
        # trước tiên lấy ra kích thước 1 token của phobert encoder
        hidden_size = self.encoder.config.hidden_size

        self.intent_head = nn.Linear(hidden_size, len(label_map_object["intent2id"]))
        self.tag_head = nn.Linear(hidden_size, len(label_map_object["tag2id"]))
        self.time_head = nn.Linear(hidden_size, len(label_map_object["time2id"]))

        # 3. Dropout
        self.dropout = nn.Dropout(p=0.1)

    # hàm forward, batch_input_ids là 1 batch - tức là B câu, mỗi câu L token, và là id của token
    def forward(self, batch_input_ids, batch_attention_mask):

        # b1. thực hiện forward của encoder
        # b2. lấy hindent_state ra là vector [B,L, 768]
        # b3. forward qua dropout
        # b4. tiếp forward qua 3 head
        # b5. trả kết quả

        outputs = self.encoder(input_ids = batch_input_ids, attention_mask=batch_attention_mask)
        hidden_state = outputs.last_hidden_state

        hidden_state_dropouted = self.dropout(hidden_state)

        intent_logits = self.intent_head(hidden_state_dropouted[:,0,:])
        tag_logits = self.tag_head(hidden_state_dropouted)
        time_logits = self.time_head(hidden_state_dropouted)

        return {
            "intent_logits": intent_logits,
            "tag_logits": tag_logits,
            "time_logits": time_logits
        }


    # tránh khi gọi model.train() thì cả encoder cx đổi thành train nên cần ghi đề phương thức này
    def train(self, mode: bool = True):
        super().train(mode)
        self.encoder.eval()
        return self





    

    