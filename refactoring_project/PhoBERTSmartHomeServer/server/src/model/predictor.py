from pydantic import BaseModel
from buildModel.PhoBERTSmartHome.PhoBERTPredictor import PhoBERTSmartHomePredictor
# {
#     "intent": "TURN_ON",
#     "tags": ["đèn", "phòng khách"],
#     "schedule": {
#         "delay": "10 phút",
#         "duration": null,
#         "scheduleStartAt": null,
#         "scheduleEndAt": null
#     }
# }
class ParsedSchedule(BaseModel):
    delay: str|None = None
    duration:  str|None = None
    scheduleStartAt: str|None = None
    scheduleEndAt: str|None = None

class ParsedCommand(BaseModel):
    intent: str 
    tags: list[str]
    schedule: ParsedSchedule | None = None


# TODO
class PhoBERTPredictor(PhoBERTSmartHomePredictor):
    def __init__(self):
        super().__init__()

    def predict(self, text:str) ->ParsedCommand:
        if text is None or text.strip() == "":
            raise ValueError("Câu lệnh không được để trống")

        # b1. gọi model thực hiện dự đoán
        result = super().predict(text)
    #    result = {
    #     "intent": "TURN_ON",

    #     "tags": {
    #         "entitys": ["đèn", "phòng khách"],
    #         "entitys_id": [
    #             [[1, 1]],
    #             [[2, 1]]
    #         ]
    #     },

    #     "times": {
    #         "entitys": ["10 phút"],
    #         "entitys_id": [
    #             [[4, 3], [5, 4]]
    #         ]
    #     }
    # }

        # b2. lấy Intent và Tags
        intent = result["intent"]
        tags = result["tags"]["entitys"]

        # b3. Lấy các Entity thời gian và nhóm nhãn tương ứng
        time_entities = result["times"]["entitys"]
        time_entities_id = result["times"]["entitys_id"]

        # b4. Chuyển đổi thông tin thời gian sang ParsedSchedule
        schedule = ParsedSchedule()

        for i in range(len(time_entities)):

            time_text = time_entities[i]
            label_id = time_entities_id[i][0][1]

            if label_id in (1, 2):
                schedule.duration = time_text

            elif label_id in (3, 4):
                schedule.delay = time_text

            elif label_id in (5, 6):
                schedule.scheduleStartAt = time_text

            elif label_id in (7, 8):
                schedule.scheduleEndAt = time_text

        # Nếu không trích xuất được thông tin thời gian
        if len(time_entities) == 0:
            schedule = None

        # B5. Trả về kết quả theo cấu trúc của Server
        return ParsedCommand(
            intent=intent,
            tags=tags,
            schedule=schedule
        )