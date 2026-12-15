from pydantic import BaseModel, Field

# 1. request
class ExtractTagsRequestDto(BaseModel):
    text: str = Field(
        min_length=1,
        description="Nội dung là đoạn mô tả thiết bị, hệ thống sẽ trích xuất các thẻ mô tả từ đoạn đó",
        examples=["Đèn phòng con gái trên tầng 2, nó có màu đỏ nhạt"],
    )

class ExtractTagsResponseDto(BaseModel):
    tags: list[str] = Field(
        description="Danh sách tags được trích xuất",
        examples=[["đèn", "phòng con gái", "tầng 2", "màu đỏ"]]
    )