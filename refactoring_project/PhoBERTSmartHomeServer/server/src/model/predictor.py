from pydantic import BaseModel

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
class PhoBERTPredictor:
    def __init__():
        pass

    def predict(self, text:str) ->ParsedCommand:
        if text is None:
            return


        return ParsedCommand(
            # TODO
        )
        

        