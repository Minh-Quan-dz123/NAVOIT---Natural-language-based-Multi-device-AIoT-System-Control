from fastapi import FastAPI

# 0. quản lý vòng đời 
# FastAPI hỗ trợ phương thức lifespan - là quản lý vòng đời của app
# dùng để nó khi app khởi động thì load trọng số đã được huấn luyện vào trong model
# lifespan là của python nhưng FastAPI tận dụng cơ chế này
from contextlib import asynccontextmanager
from server.src.model.predictor import PhoBERTPredictor

@asynccontextmanager
async def appLifeManager(app: FastAPI):
    # 1 khi khởi động server sẽ chạy ở đây trước
    print("Start Server: bắt đầu khởi động tài nguyên server ")

    # khởi động instance và load trọng số vào model
    app.state.predictor = PhoBERTPredictor()

    try:
        yield
    finally: 

        del app.state.predictor
        # 2 sau yield được chạy khi server tắt
        # delete instance model 
        print("End Server: đã tắt server và giải phóng model")



# 1. tạo instance app
app = FastAPI(
    title="PhoBERTSmartHome Server",
    description="Server nội bộ dùng để trích xuất thông tin như ý định, thẻ mô tả và thông tin lịch từ một câu nói",
    docs_url="/docs",             # Swagger UI - tự động, ko cần viết thông tin nhiều như Nestjs
    openapi_url="/openapi.json",   # Tài liệu chứa cấu hình chi tiết 1 API
    debug=True,
    lifespan=appLifeManager,
)

# 2. Cấu hình middleware (tùy, chưa triển khai)

# 3. include các router
# ví dụ : app.include_router(binding_router), trong đó binding_router là 
# binding_router = APIRouter(       // ở file khác
#     prefix="/api/devices",
#     tags=["Device Binding"],
# )
# 3.0. prefix gốc
from fastapi import APIRouter

routerRoot = APIRouter(
    prefix="/internal",
    # tags=["NLP"],  # phục vụ swagger
)

# 3.1. POST	/extract-tags	Trích xuất tag từ mô tả thiết bị	Internal Key
from server.src.module.extractTagsModule.extractTagsController import extractTagsRouter
routerRoot.include_router(extractTagsRouter)

# 3.2. POST	/parse-command	Trích xuất intent, tags và schedule từ câu lệnh	Internal Key
from server.src.module.parseCommandModule.parseCommandController import ParseCommandRouter
routerRoot.include_router(ParseCommandRouter)

app.include_router(routerRoot)

# 4. tạo endpoint cơ bản
@app.get("/")
def home():
    return {"message" : "Server is running"}


# ----Chạy server chính thức ----
# lệnh tại/PhoBERTSmartHomeServer : python -m server.src.main
import uvicorn
if __name__ == "__main__":
    uvicorn.run(
        "server.src.main:app", # "tên_module:tên_biến" <=> tên file/path tính từ root lại lệnh python -m src.main : tên đối tượng fastapi
        host="localhost",
        port=8000,
        reload=True,
    )


