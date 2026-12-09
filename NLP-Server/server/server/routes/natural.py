
import unicodedata

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
)

from server.server.auth import verify_jwt

from server.server.schemas import (
    NaturalCommandRequest,
    ParsedCommand,
)

from server.server.services.natural_control import (
    execute_natural_command as run_natural_command,
)


router = APIRouter(
    prefix="/api/commands/natural",
)


# ==================================================
# 1. PHÂN TÍCH CÂU LỆNH
# ==================================================

@router.post(
    "/parse",
    response_model=ParsedCommand
)
def parse_natural_command(
    payload: NaturalCommandRequest,
    request: Request,
):

    text = payload.text.strip()

    if not text:

        raise HTTPException(
            status_code=422,
            detail="Câu lệnh không được để trống."
        )

    predictor = request.app.state.predictor

    if predictor is None:

        raise HTTPException(
            status_code=503,
            detail="Bộ dự đoán chưa sẵn sàng."
        )

    return predictor.predict(text)


# ==================================================
# 2. SINH TAGS TỪ MÔ TẢ DEVICE
# ==================================================

@router.post(
    "/extract-tags",
    tags=["Device Tag Management"]
)
def extract_device_tags(
    payload: NaturalCommandRequest,
    request: Request,
    token: str = Depends(verify_jwt),
):

    # 2.1. Chuẩn hóa mô tả đầu vào
    description = unicodedata.normalize(
        "NFC",
        payload.text
    )

    description = " ".join(description.split())

    if not description:

        raise HTTPException(
            status_code=422,
            detail="Mô tả không được để trống."
        )

    # 2.2. Lấy Predictor hiện tại
    predictor = request.app.state.predictor

    if predictor is None:

        raise HTTPException(
            status_code=503,
            detail="Bộ dự đoán chưa sẵn sàng."
        )

    # Không dùng MockPredictor để sinh Tags thật
    if request.app.state.predictor_mode != "phobert":

        raise HTTPException(
            status_code=503,
            detail="PhoBERT chưa được kích hoạt."
        )

    # 2.3. Chạy mô hình PhoBERT
    parsed = predictor.predict(description)

    # Không sử dụng Intent và Schedule Entities
    # Chỉ lấy danh sách Device Tags

    tags = []

    for tag in parsed.deviceTags:

        # Chuẩn hóa Unicode
        value = unicodedata.normalize("NFC", tag)

        # Chuẩn hóa chữ thường và khoảng trắng
        value = " ".join(value.lower().split())

        # Bỏ Tag rỗng
        if not value:
            continue

        # Kiểm tra giới hạn database
        if len(value) > 150:

            raise HTTPException(
                status_code=422,
                detail="Tag vượt quá 150 ký tự."
            )

        # Loại bỏ Tag trùng lặp
        if value not in tags:

            tags.append(value)

    # 2.4. Kiểm tra kết quả
    if not tags:

        raise HTTPException(
            status_code=422,
            detail=(
                "Không trích xuất được Tag từ mô tả. "
                "Vui lòng mô tả thiết bị rõ hơn."
            )
        )

    if len(tags) > 20:

        raise HTTPException(
            status_code=422,
            detail="Số lượng Tags vượt quá 20."
        )

    # 2.5. Trả kết quả cho Frontend
    return {
        "description": description,
        "tags": tags,
        "predictor": parsed.predictor
    }


# ==================================================
# 3. THỰC THI CÂU LỆNH TỰ NHIÊN
# ==================================================

@router.post(
    "/execute",
    tags=["Natural Language Control"]
)
async def execute_natural_command(
    body: NaturalCommandRequest,
    request: Request,
    token: str = Depends(verify_jwt),
):

    return await run_natural_command(
        body,
        request,
        token,
    )
