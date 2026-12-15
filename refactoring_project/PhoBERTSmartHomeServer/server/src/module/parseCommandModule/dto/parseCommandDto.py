from pydantic import BaseModel, Field

class ParseCommandRequestDto(BaseModel):
    text: str = Field(
        min_length=1,
        description="Nhập câu điều khiển hoặc lên lịch hoạt động cho thiết bị"
    )