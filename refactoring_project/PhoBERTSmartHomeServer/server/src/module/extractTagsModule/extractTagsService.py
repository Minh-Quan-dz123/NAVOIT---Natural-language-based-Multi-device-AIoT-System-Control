from fastapi import HTTPException, status, Request
from .dto.extractTagsDto import ExtractTagsResponseDto

def extract_tags_service(description: str, request: Request) -> ExtractTagsResponseDto:
    if (description is None) or (description.strip() == ""):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="đoạn mô tả không được rỗng")

    # gọi model ra
    predictor = request.app.state.predictor

    result = predictor.predict(description)
    if not result.tags:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Không trích xuất được các thẻ mô tả")
    return ExtractTagsResponseDto(tags=result.tags)

    
