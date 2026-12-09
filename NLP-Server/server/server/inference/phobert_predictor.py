# Thư viện	            Vai trò trong dự án
# py_vncorenlp	        Phân đoạn từ tiếng Việt
# transformers	        Cung cấp Tokenizer, kiến trúc PhoBERT và cơ chế nạp pretrained model
# torch	                Quản lý Tensor, thực hiện tính toán
# torch.nn	            Xây dựng mạng neural, ba head và hàm Loss
# torch.optim	        Cập nhật trọng số khi training
# torch.utils.data	    Quản lý Dataset, chia batch

# tài nguyên: tài nguyên VnCoreNLP, PhoBERT-base-v2 (vocaburary, tokenizer, config, trọng số pretrained)

import json
import torch

from model.PhoBERTSmartHome.preprocessing.word_segment import WordSegmenter
from model.PhoBERTSmartHome.preprocessing.phobert_tokenizer import PhoBERTTokenizer
from model.PhoBERTSmartHome.nlp.model import SmartHomePhoBERT

from server.server.schemas import ParsedCommand, TimeEntity


# là lớp thực hiện dự đoán
class PhoBERTPredictor:

    def __init__(
        self,
        intent_checkpoint_path: str,
        tag_checkpoint_path: str,
        time_checkpoint_path: str,
        vncorenlp_dir: str,
        label_maps_path: str,
        model_name: str = "vinai/phobert-base-v2"
    ):
        # 1. thuộc tính cấu hình
        self.intent_checkpoint_path = intent_checkpoint_path
        self.tag_checkpoint_path = tag_checkpoint_path
        self.time_checkpoint_path = time_checkpoint_path
        
        self.vncorenlp_dir = vncorenlp_dir     # đường dấn đến thư mục chứa tài nguyên vncorenlp
        self.label_maps_path = label_maps_path # Đường dẫn file ánh xạ nhãn
        self.max_length = 256                  # giới hạn số token đầu vào
        self.model_name = model_name           # tên hoặc đường dẫn PhoBERT

        self.segmenter = None   # WordSegmenter: có word_segment() của VnCoreNLP
        self.tokenizer = None   # PhoBERTTTokenizer : encode() 
        self.model = None       # SmartHomePhoBERT, chứa luôn DecoderPrediction  : forward() đầu ra là logits của ba head => nhãn, tags
        self.label_maps = None  # Bảng ánh xạ nhãn

        self.device = torch.device("cpu")      # Quy định chạy interence trên CPU hay GPU

        if not self.intent_checkpoint_path.strip():
            raise ValueError("intent_checkpoint_path đang rỗng")

        if not self.tag_checkpoint_path.strip():
            raise ValueError("tag_checkpoint_path đang rỗng")

        if not self.time_checkpoint_path.strip():
            raise ValueError("time_checkpoint_path đang rỗng")

        if not self.vncorenlp_dir.strip():
            raise ValueError("vncorenlp_dir đang rỗng")
        
        # Load model một lần khi NLP Server khởi động.
        self.load_model()

    # 1. LOAD MODEL VÀ CÔNG CỤ TIỀN XỬ LÝ
    def load_model(self):


        # Sau khi có checkpoint:
        #
        # 1. Đọc dataset/config/label_maps.json
        # 2. Khởi tạo WordSegmenter
        # 3. Khởi tạo PhoBERTTokenizer
        # 4. Khởi tạo SmartHomePhoBERT
        # 5. Load trọng số đã fine-tune
        # 6. Chuyển model sang eval()
        #
        
        # B1. Load bảng ánh xạ nhãn và label_maps
        with open(self.label_maps_path,"r",encoding="utf-8") as file:
            self.label_maps = json.load(file)

        # B2. khởi tạo instance WordSegmenter
        self.segmenter = WordSegmenter(model_dir = self.vncorenlp_dir)

        # B3. khởi tạo PhoBERTTokenizer
        self.tokenizer = PhoBERTTokenizer(model_name = self.model_name, max_length=self.max_length)

        # B4. Khởi tạo SmartHomePhoBERT
        self.model = SmartHomePhoBERT(
            num_intents=len(self.label_maps["intent2id"]),
            num_tag_labels=len(self.label_maps["tag2id"]),
            num_time_labels=len(self.label_maps["time2id"]),
            model_name=self.model_name,
            freeze_encoder=True
        )

        # B5. nạp trọng số vào mô hình và chuyển sang chế độ inference
        self.load_weight_for_3_head(
            intent_checkpoint_path=self.intent_checkpoint_path,
            tag_checkpoint_path=self.tag_checkpoint_path,
            time_checkpoint_path=self.time_checkpoint_path
        )

        # Chuyển model sang thiết bị thực thi
        self.model.to(self.device)

        # Chuyển sang chế độ inference
        self.model.eval()

    # 2. Hàm hoad trọng số
    def load_weight_for_3_head(
        self,
        intent_checkpoint_path,
        tag_checkpoint_path,
        time_checkpoint_path
    ):
        # B1. Nạp trọng số Intent Head
        intent_state_dict = torch.load(
            intent_checkpoint_path,
            map_location=self.device,
            weights_only=True
        )
        self.model.intent_head.load_state_dict(intent_state_dict)

        # B2. Nạp trọng số Device Tag Head
        tag_state_dict = torch.load(
            tag_checkpoint_path,
            map_location=self.device,
            weights_only=True
        )
        self.model.tag_head.load_state_dict(tag_state_dict)

        # B3. Nạp trọng số Schedule Head
        time_state_dict = torch.load(
            time_checkpoint_path,
            map_location=self.device,
            weights_only=True
        )
        self.model.time_head.load_state_dict(time_state_dict)

    # 3, input là outputs của SmartHomePhoBERT
    def decode_predictions(self, outputs, tokenized):

        # 1. Dùng argmax để lấy Label ID
        intent_id = torch.argmax(outputs["intent_logits"], dim=-1).item()
        tag_ids = torch.argmax(outputs["tag_logits"], dim=-1)[0].tolist()
        time_ids = torch.argmax(outputs["time_logits"], dim=-1)[0].tolist()

        # 2. Chuyển Label ID thành tên nhãn
        intent_label = self.label_maps["id2intent"][str(intent_id)]

        tag_labels = [
            self.label_maps["id2tag"][str(tag_id)]
            for tag_id in tag_ids
        ]

        time_labels = [
            self.label_maps["id2time"][str(time_id)]
            for time_id in time_ids
        ]

        # 3. Ánh xạ nhãn subword về word
        word_ids = []
        word_tag_labels = []
        word_time_labels = []

        previous_word_id = None

        for i, word_id in enumerate(tokenized.word_ids):

            if word_id is None:
                continue

            if word_id == previous_word_id:
                continue

            word_ids.append(word_id)
            word_tag_labels.append(tag_labels[i])
            word_time_labels.append(time_labels[i])

            previous_word_id = word_id

        # 4. Gom các word_id thuộc cùng một Tag
        tag_word_ids = []
        current_tag = []

        for word_id, label in zip(word_ids, word_tag_labels):

            if label == "B-TAG":
                if current_tag:
                    tag_word_ids.append(current_tag)

                current_tag = [word_id]

            elif label == "I-TAG":
                if current_tag:
                    current_tag.append(word_id)

            elif label == "O":
                if current_tag:
                    tag_word_ids.append(current_tag)
                    current_tag = []

        if current_tag:
            tag_word_ids.append(current_tag)

        # 5. Trích xuất nội dung Device Tags
        device_tags = []

        for group in tag_word_ids:

            start = tokenized.words[group[0]].start
            end = tokenized.words[group[-1]].end

            tag = tokenized.original[start:end]

            device_tags.append(tag)

        # 6. Giải mã Time Entities
        time_entities = []
        current_time = []
        current_type = None

        for word_id, label in zip(word_ids, word_time_labels):

            if label.startswith("B-"):
                if current_time:
                    time_entities.append(
                        TimeEntity(
                            type=current_type,
                            text=tokenized.original[
                                tokenized.words[current_time[0]].start:
                                tokenized.words[current_time[-1]].end
                            ]
                        )
                    )

                current_time = [word_id]
                current_type = label[2:]

            elif label.startswith("I-"):
                if current_time and label[2:] == current_type:
                    current_time.append(word_id)

                elif current_time:
                    time_entities.append(
                        TimeEntity(
                            type=current_type,
                            text=tokenized.original[
                                tokenized.words[current_time[0]].start:
                                tokenized.words[current_time[-1]].end
                            ]
                        )
                    )

                    current_time = []
                    current_type = None

            elif label == "O":
                if current_time:
                    time_entities.append(
                        TimeEntity(
                            type=current_type,
                            text=tokenized.original[
                                tokenized.words[current_time[0]].start:
                                tokenized.words[current_time[-1]].end
                            ]
                        )
                    )

                current_time = []
                current_type = None

        if current_time:
            time_entities.append(
                TimeEntity(
                    type=current_type,
                    text=tokenized.original[
                        tokenized.words[current_time[0]].start:
                        tokenized.words[current_time[-1]].end
                    ]
                )
            )

        # 7. Trả về ba kết quả dự đoán
        return intent_label, device_tags, time_entities
        

    # 2. DỰ ĐOÁN CÂU LỆNH
    def predict(self, text: str) -> ParsedCommand:

        segmented = self.segmenter.segment(text)
        tokenized = self.tokenizer.encode(segmented)

        # lấy input_ids và attention_mask chuyển về dạng tensor (hiện tại là list)
        input_ids=torch.tensor([tokenized.input_ids], dtype=torch.long, device=self.device)
        attention_mask=torch.tensor([tokenized.attention_mask], dtype=torch.long, device=self.device)

        # Đưa vào SmartHomePhoBERT
        with torch.inference_mode():
            outputs = self.model(input_ids, attention_mask) # PyTorch sẽ tự động gọi phương thức forward() của SmartHomePhoBERT.
            # outputs = {
            #     "intent_logits": ...,  # [1, 6]
            #     "tag_logits": ...,     # [1, L, 3]
            #     "time_logits": ...     # [1, L, 9]
            # }

        # Giải mã kết quả dự đoán
        intent_label, device_tags, time_entities = (self.decode_predictions(outputs, tokenized))

        return ParsedCommand(
            text=text,
            intent=intent_label,
            deviceTags=device_tags,
            timeEntities=time_entities,
            predictor="phobert"
        )
    
        

# intent_label = "TURN_ON"
# tag_labels = ["O", "O", "B-TAG", "B-TAG", "I-TAG", "O"]
# time_labels = ["O", "O", "O", "O", "O", "O"]

# tokenized = TokenizedText(
#     original="Bật đèn phòng khách",
#     segmented="Bật đèn phòng_khách",
#     words=[
#         SegmentedWord(value="Bật", start=0, end=3),
#         SegmentedWord(value="đèn", start=4, end=7),
#         SegmentedWord(value="phòng_khách", start=8, end=19)
#     ],
#     tokens=["<s>", "Bật", "đèn", "phòng_@@", "khách", "</s>"],
#     input_ids=[0, 125, 456, 789, 321, 2],
#     attention_mask=[1, 1, 1, 1, 1, 1],
#     word_ids=[None, 0, 1, 2, 2, None]
# )



        
