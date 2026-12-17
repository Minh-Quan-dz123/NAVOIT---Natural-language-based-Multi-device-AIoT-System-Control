from fastapi import Header, HTTPException, status

import os
from dotenv import load_dotenv
import secrets
# gọi load_dotenv để tự động đọc file .env và nạp vào môi trường (khi chạy)
from pathlib import Path


ENV_PATH = Path(__file__).resolve().parents[3]/".env"
load_dotenv(ENV_PATH)

# lấy biến
internal_key = os.getenv("INTERNAL_KEY")

if not internal_key:
    raise RuntimeError("Chưa cấu hình INTERNAL_KEY")

def verifykey(internalKey: str|None = Header(None, alias="Internal-Key")):
    if (internalKey is None) or not (secrets.compare_digest(internalKey.encode(), internal_key.encode())):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Internal Key không hợp lệ")
    