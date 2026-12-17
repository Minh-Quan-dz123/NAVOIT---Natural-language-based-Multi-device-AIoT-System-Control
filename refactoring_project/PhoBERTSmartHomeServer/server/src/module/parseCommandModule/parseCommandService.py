from fastapi import HTTPException, status, Request
from server.src.model.predictor import ParsedCommand


def parseCommandService(x: str, request: Request) -> ParsedCommand:
    # 1. lấy model ra, gọi hàm, kiểm tra kết quả
    if (x is None) or (x.strip() == ""):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Câu lệnh không hợp lệ")

    predictor = request.app.state.predictor
    
    return predictor.predict(x.strip())