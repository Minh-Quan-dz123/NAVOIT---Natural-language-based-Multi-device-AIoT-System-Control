# Hướng dẫn xây dựng FastAPI Internal Server

## 1. Phạm vi và nguyên tắc

Tài liệu tập trung vào cú pháp FastAPI, các hàm, tham số và cách sử dụng để tự viết server Python. Không quy định kiến trúc hay cách chia thư mục; các ví dụ nhỏ có thể viết ngay trong `main.py`.

Trong hệ thống này, FastAPI Server là dịch vụ nội bộ (ví dụ NLP Server), giao tiếp HTTP/JSON với ManagementServer. Hai server sử dụng cùng một Internal Key để xác thực các request nội bộ, không sử dụng JWT người dùng để thay thế Internal Key.

- ManagementServer gọi FastAPI: gửi header `X-Internal-Key`, FastAPI kiểm tra key trước khi chạy endpoint.
- FastAPI gọi ManagementServer: gửi cùng header và key, ManagementServer kiểm tra ở phía nhận.
- ManagementServer chịu trách nhiệm xác thực và phân quyền người dùng trước khi chuyển yêu cầu nội bộ. Key chỉ xác thực dịch vụ giữ key, không tự chứng minh quyền của một user cụ thể.

Quy ước `X-Internal-Key` và độ dài tối thiểu 32 byte UTF-8 được lấy từ tài liệu Device Registry API đã cung cấp. Các URL nội bộ trong ví dụ dưới đây là URL minh họa, không phải hợp đồng API đã xác nhận của ManagementServer hiện tại.

## 2. Cài đặt và chạy server

Yêu cầu ví dụ: Python 3.10 trở lên, Pydantic v2.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install fastapi "uvicorn[standard]" httpx python-dotenv pytest
```

- `fastapi`: xây dựng ứng dụng HTTP/ASGI.
- `uvicorn`: chạy ứng dụng ASGI và lắng nghe HTTP.
- `httpx`: gửi HTTP request từ FastAPI sang ManagementServer.
- `python-dotenv`: đọc cấu hình từ `.env` khi phát triển local.
- `pytest`: kiểm thử.

Ví dụ `main.py` tối thiểu (chưa có xác thực, chỉ dùng để học cú pháp):

```python
from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def home():
    return {"message": "Server is running"}
```

Chạy trong thư mục chứa `main.py`:

```powershell
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

- `main:app`: module `main.py`, biến ứng dụng `app`.
- `--host 127.0.0.1`: chỉ lắng nghe trên máy local. Dùng `0.0.0.0` nếu ManagementServer ở máy/container khác và cần kết nối qua mạng được kiểm soát.
- `--port 8000`: cổng HTTP.
- `--reload`: tự tải lại khi sửa mã; chỉ dùng khi phát triển.
- `--workers 1`: số tiến trình; mỗi worker có tài nguyên và bản model riêng. Không kết hợp chế độ reload với nhiều worker.

Truy cập `http://127.0.0.1:8000/docs` để thử Swagger UI.

Hoặc chạy bằng Python:

```python
import uvicorn

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
```

## 3. Khởi tạo FastAPI — FastAPI()

```python
from fastapi import FastAPI

app = FastAPI(
    title="NLP Internal Server",
    description="Internal API for ManagementServer",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    debug=False
)
```

| Tham số | Công dụng |
|---|---|
| `title`, `description`, `version` | Thông tin ứng dụng trên OpenAPI |
| `docs_url` | URL Swagger UI; `None` để tắt |
| `redoc_url` | URL ReDoc; `None` để tắt |
| `openapi_url` | URL tài liệu OpenAPI JSON; `None` để tắt |
| `debug` | Bật thông tin debug; không bật khi triển khai thật |
| `lifespan` | Hàm quản lý startup/shutdown |
| `dependencies` | Các dependency chung cho path operation |
| `exception_handlers` | Đăng ký hàm xử lý exception |

## 4. Khai báo API — các HTTP method

```python
@app.get("/devices")
def get_devices():
    return []

@app.post("/devices", status_code=201)
def create_device():
    return {"message": "Created"}

@app.put("/devices/{device_id}")
def replace_device(device_id: int):
    return {"id": device_id}

@app.patch("/devices/{device_id}")
def update_device(device_id: int):
    return {"id": device_id}

@app.delete("/devices/{device_id}")
def delete_device(device_id: int):
    return {"id": device_id}
```

Decorator `@app.get()`, `@app.post()`, `@app.put()`, `@app.patch()`, `@app.delete()` đăng ký hàm xử lý cho method và URL tương ứng. Ngoài ra có `head()`, `options()`, `trace()` và `api_route(path, methods=[...])`.

Các tham số thường gặp (áp dụng tương tự với router):

| Tham số | Công dụng |
|---|---|
| `path` | URL, ví dụ `/internal/predict` |
| `status_code` | HTTP status mặc định khi thành công |
| `response_model` | Kiểu dữ liệu đầu ra cần kiểm tra và lọc |
| `response_class` | Loại response, ví dụ `PlainTextResponse` |
| `tags` | Nhóm API trên Swagger |
| `summary`, `description` | Mô tả API |
| `dependencies` | Dependency chạy trước hàm endpoint |
| `responses` | Mô tả các response bổ sung trên OpenAPI; không tự tạo logic lỗi |
| `deprecated` | Đánh dấu API đã lỗi thời |
| `include_in_schema` | Có đưa API vào OpenAPI không; không phải cơ chế bảo mật |

## 5. Nhận dữ liệu từ request

```python
from fastapi import Request, Path, Query, Body, Header, Cookie
from pydantic import BaseModel

class PredictRequest(BaseModel):
    text: str

@app.post("/internal/users/{user_id}/predict")
def predict(
    request: Request,
    user_id: int = Path(..., ge=1),
    limit: int = Query(10, ge=1, le=100),
    dto: PredictRequest = Body(...),
    request_id: str | None = Header(None, alias="X-Request-Id"),
    session_id: str | None = Cookie(None)
):
    return {"userId": user_id, "text": dto.text, "limit": limit}
```

Ví dụ: `POST /internal/users/1/predict?limit=5`, body JSON `{"text": "Bật đèn"}`.

| Cú pháp | Nguồn dữ liệu |
|---|---|
| `Path()` | Tham số nằm trong URL path |
| `Query()` | Query string sau dấu `?` |
| `Body()` | HTTP request body |
| `Header()` | HTTP header (không phân biệt hoa thường) |
| `Cookie()` | Cookie |
| `Form()` | Dữ liệu form |
| `File()`, `UploadFile` | File được upload |
| `Request` | Đối tượng request gốc |

`Form()` và upload file thường cần cài thêm `python-multipart`.

FastAPI có thể tự suy ra: tên tham số trùng path là path parameter; Pydantic model mặc định là request body; tham số đơn giản còn lại mặc định là query.

### 5.1. Các tham số validation

| Tham số | Công dụng |
|---|---|
| `...` | Bắt buộc cung cấp giá trị |
| `default` | Giá trị mặc định (trừ path bắt buộc) |
| `gt`, `ge` | Lớn hơn, lớn hơn hoặc bằng |
| `lt`, `le` | Nhỏ hơn, nhỏ hơn hoặc bằng |
| `min_length`, `max_length` | Giới hạn độ dài |
| `pattern` | Kiểm tra biểu thức chính quy |
| `alias` | Tên bên ngoài dùng trong request |
| `description` | Mô tả trên tài liệu API |

```python
@app.get("/search")
def search(q: str = Query(..., min_length=1, max_length=100)):
    return {"q": q}
```

Nếu muốn nhận một chuỗi trong body JSON dạng `{"text": "Bật đèn"}` mà không tạo DTO, dùng `text: str = Body(..., embed=True)`.

### 5.2. Đối tượng Request

```python
@app.post("/inspect")
async def inspect_request(request: Request):
    data = await request.json()
    return {"method": request.method, "path": request.url.path, "data": data}
```

Có thể truy cập `request.headers`, `request.query_params`, `request.path_params`, `request.cookies`, `request.client`, `request.app`, `request.state`, `await request.body()` và `await request.json()`.

Dùng DTO để FastAPI tự kiểm tra dữ liệu thay vì tự đọc JSON nếu có thể. Không ghi log toàn bộ header hoặc body nhạy cảm.

## 6. Pydantic — DTO và response_model

```python
from pydantic import BaseModel, Field

class PredictRequest(BaseModel):
    userId: int = Field(gt=0)
    text: str = Field(min_length=1, max_length=500)
    context: str | None = None

class PredictResponse(BaseModel):
    intent: str
    tags: list[str]

@app.post("/internal/predict", response_model=PredictResponse)
def predict(dto: PredictRequest):
    return {"intent": "TURN_ON", "tags": ["đèn"]}
```

Kết quả ở đây chỉ là dữ liệu minh họa, chưa gọi model AI.

- `Field()` hỗ trợ các ràng buộc như `gt`, `ge`, `min_length`, `max_length`, `pattern`, `alias`, `description`, `default_factory`.
- `str | None = None`: cho phép null và không bắt buộc gửi trường. Nếu chỉ viết `str | None` thì vẫn bắt buộc gửi trường (có thể null).
- `dto.model_dump()`: chuyển model sang dict.
- `dto.model_dump(exclude_unset=True)`: chỉ lấy những trường đã được truyền, hữu ích cho PATCH.
- `dto.model_dump(mode="json", by_alias=True)`: dict phù hợp JSON và sử dụng alias khi có.
- `PredictRequest.model_validate(data)`: tạo model và kiểm tra dict đầu vào.

`response_model` giúp kiểm tra cấu trúc đầu ra và loại bỏ trường ngoài schema; không tự sửa logic nghiệp vụ sai. Lỗi validation request mặc định trả HTTP 422.

## 7. APIRouter — đăng ký nhóm API

```python
from fastapi import APIRouter

router = APIRouter(prefix="/internal", tags=["NLP"])

@router.get("/health")
def health():
    return {"status": "ok"}

app.include_router(router)
```

URL cuối cùng là `/internal/health`. `APIRouter()` hỗ trợ `prefix`, `tags`, `dependencies`, `responses`, `include_in_schema`, `deprecated`. `app.include_router(router, prefix=..., tags=..., dependencies=...)` có thể bổ sung prefix và dependency lúc đăng ký. Không bắt buộc tách router ra file khác.

## 8. Xử lý HTTP response và exception

```python
from fastapi import HTTPException, Response, status
from fastapi.responses import JSONResponse

@app.get("/devices/{device_id}")
def get_device(device_id: int):
    if device_id <= 0:
        raise HTTPException(status_code=400, detail="ID không hợp lệ")
    return {"id": device_id}

@app.get("/custom")
def custom_response():
    return JSONResponse(status_code=200, content={"ok": True}, headers={"X-Result": "ok"})

@app.delete("/devices/{device_id}", status_code=204)
def delete_device(device_id: int):
    return Response(status_code=status.HTTP_204_NO_CONTENT)
```

`HTTPException(status_code, detail, headers=None)` dừng xử lý và trả lỗi. Mặc định lỗi có dạng `{"detail": "..."}`.

| HTTP status | Ý nghĩa thường dùng |
|---|---|
| 200 / 201 / 204 | Thành công / tạo mới / thành công không có body |
| 400 / 422 | Lỗi yêu cầu nghiệp vụ / lỗi validation dữ liệu |
| 401 / 403 | Thiếu hoặc sai thông tin xác thực / đã xác thực nhưng không có quyền |
| 404 / 409 | Không tìm thấy / xung đột dữ liệu |
| 500 | Lỗi không mong muốn của server |
| 502 / 503 / 504 | Lỗi từ dịch vụ phụ thuộc / tạm không sẵn sàng / quá hạn chờ upstream |

Xử lý tập trung một loại lỗi tự định nghĩa:

```python
class ServiceError(Exception):
    pass

@app.exception_handler(ServiceError)
async def handle_service_error(request: Request, exc: ServiceError):
    return JSONResponse(status_code=500, content={"detail": "Internal service error"})
```

Các response khác: `PlainTextResponse`, `HTMLResponse`, `FileResponse`, `StreamingResponse`, `RedirectResponse` (import từ `fastapi.responses`). Khi trả trực tiếp đối tượng `Response`, FastAPI không tự lọc nội dung qua `response_model`.

## 9. Dependency Injection — Depends()

```python
from fastapi import Depends

def get_service():
    return {"name": "NLP Service"}

@app.get("/info")
def info(service: dict = Depends(get_service)):
    return service
```

FastAPI tự gọi `get_service` và truyền kết quả vào `service`. Truyền tên hàm, không gọi `get_service()` trong `Depends()`.

`Depends(dependency, use_cache=True)` mặc định tái sử dụng kết quả dependency trong cùng một request. Đây không phải cơ chế singleton cho toàn bộ server.

Có ba mức đăng ký dependency (các dòng dưới là phương án độc lập):

```python
# 1. Một endpoint
@app.get("/example", dependencies=[Depends(get_service)])
def example():
    return {"ok": True}

# 2. Một router
router = APIRouter(dependencies=[Depends(get_service)])

# 3. Toàn bộ path operation của ứng dụng
app = FastAPI(dependencies=[Depends(get_service)])
```

Nếu chỉ cần chạy kiểm tra quyền, không cần sử dụng giá trị trả về, khai báo trong `dependencies=[...]` là đủ.

## 10. Internal Key — xác thực giữa hai server

### 10.1. Tạo key và cấu hình

Tạo key ngẫu nhiên một lần, sau đó cấu hình đúng cùng giá trị ở cả hai server:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Ví dụ `.env` của FastAPI (thay placeholder bằng key vừa tạo):

```dotenv
INTERNAL_KEY=THAY_BANG_KEY_NGAU_NHIEN_DA_TAO
MANAGEMENT_SERVER_URL=http://127.0.0.1:3000
APP_ENV=development
```

ManagementServer có thể đặt tên biến môi trường khác, nhưng giá trị và tên HTTP header phải giống nhau. URL localhost ở trên chỉ phù hợp khi cả hai chạy trên cùng máy; trong container/mạng riêng phải thay bằng địa chỉ service thích hợp.

Thêm `.env` vào `.gitignore`. Không commit, gửi ra frontend, đưa vào URL/query, trả key trong response hoặc ghi log key. Khi triển khai dùng biến môi trường hoặc secret manager.

### 10.2. Cách đơn giản — Header() + Depends()

Ví dụ độc lập, giả sử `INTERNAL_KEY` đã được đọc từ cấu hình và kiểm tra hợp lệ khi startup:

```python
import secrets
from fastapi import FastAPI, Header, Depends, HTTPException

def verify_internal_key(key: str | None = Header(None, alias="X-Internal-Key")):
    if key is None or not secrets.compare_digest(key.encode("utf-8"), INTERNAL_KEY.encode("utf-8")):
        raise HTTPException(status_code=401, detail="Invalid internal key")

app = FastAPI(dependencies=[Depends(verify_internal_key)])
```

Dùng `Header(None, ...)` để tự xử lý thiếu key bằng 401 thay vì lỗi validation 422. `compare_digest()` so sánh hạn chế rò rỉ thông tin qua thời gian thực thi; chuyển sang bytes để hỗ trợ so sánh UTF-8 an toàn.

### 10.3. Cách sử dụng APIKeyHeader — thuận tiện cho Swagger

```python
from fastapi.security import APIKeyHeader

internal_key_header = APIKeyHeader(name="X-Internal-Key", auto_error=False)

def verify_internal_key(key: str | None = Depends(internal_key_header)):
    if key is None or not secrets.compare_digest(key.encode("utf-8"), INTERNAL_KEY.encode("utf-8")):
        raise HTTPException(status_code=401, detail="Invalid internal key", headers={"WWW-Authenticate": "APIKey"})

app = FastAPI(dependencies=[Depends(verify_internal_key)])
```

- `name`: tên header.
- `auto_error=False`: cho phép tự quyết định status lỗi khi thiếu key.
- `scheme_name`, `description`: tên và mô tả cơ chế bảo mật trên OpenAPI.
- `APIKeyHeader` chỉ lấy key từ request và mô tả security scheme; chính `verify_internal_key()` mới kiểm tra key có đúng không.
- Swagger có nút **Authorize** để nhập key và gửi header với các API cần xác thực.

Chọn một trong hai cách, không cần sử dụng cả hai. Ví dụ hoàn chỉnh ở mục 14 sử dụng `APIKeyHeader`.

**Chú ý:** dependency toàn app áp dụng cho các path operation FastAPI thông thường, không bảo vệ tự động các route tài liệu Swagger/ReDoc/OpenAPI hay ASGI app mount riêng. Tắt docs trong production và hạn chế truy cập mạng. Nếu bổ sung WebSocket, cần áp dụng xác thực phù hợp cho handshake riêng.

### 10.4. Giới hạn bảo mật

Shared key không mã hóa HTTP, không xác thực từng user, không chống replay và không phân biệt server nào trong số các bên cùng giữ key. Phải giới hạn truy cập bằng private network/firewall; dùng HTTPS/TLS cho kết nối giữa máy qua mạng không tin cậy (ưu tiên TLS kể cả mạng nội bộ). Không tắt kiểm tra chứng chỉ. Khi key bị lộ, đổi key đồng bộ hai bên. Với lệnh điều khiển thiết bị, kiểm tra quyền sở hữu và cân nhắc command ID/idempotency để tránh thực thi lặp.

## 11. Lifespan và app.state

```python
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.message = "Shared resource"
    try:
        yield
    finally:
        del app.state.message

app = FastAPI(lifespan=lifespan)

@app.get("/state")
def get_state(request: Request):
    return {"data": request.app.state.message}
```

- Trước `yield`: startup, khởi tạo tài nguyên trước khi nhận request.
- Sau `yield` (trong `finally`): dọn tài nguyên khi shutdown bình thường hoặc khi context thoát do lỗi.
- `app.state`: lưu tài nguyên dùng chung trong một tiến trình; `request.state` dùng cho từng request.
- NLP Server có thể load PhoBERT, tokenizer, VnCoreNLP tại startup; không load lại mỗi request. Mỗi worker vẫn có bản model riêng.
- `app.state` không tự đảm bảo an toàn khi nhiều request truy cập đối tượng mutable.

## 12. FastAPI gọi ManagementServer bằng HTTPX

HTTPX là thư viện HTTP client, không phải cú pháp riêng của FastAPI.

### 12.1. Khởi tạo client

```python
import httpx

client = httpx.AsyncClient(
    base_url=MANAGEMENT_SERVER_URL,
    headers={"X-Internal-Key": INTERNAL_KEY},
    timeout=httpx.Timeout(10.0, connect=3.0),
    follow_redirects=False
)
```

Nên tạo client trong lifespan và gọi `await client.aclose()` khi shutdown (hoặc dùng `async with`). Tái sử dụng client giúp tận dụng connection pool. Chỉ gửi key đến ManagementServer đã cấu hình; không nhận URL đích tùy ý từ request người dùng.

### 12.2. Gửi request

Các path dưới đây là minh họa, cần thay theo API ManagementServer thật:

```python
response = await client.get("/internal/catalog", params={"userId": 1})
response = await client.post("/internal/result", json={"userId": 1, "intent": "TURN_ON"})
response = await client.patch("/internal/devices/1", json={"status": "ON"})
response = await client.delete("/internal/schedules/1")
```

| Tham số / thuộc tính | Công dụng |
|---|---|
| `base_url` | Địa chỉ gốc của ManagementServer |
| `headers` | HTTP header gửi kèm (client hoặc từng request) |
| `timeout` | Giới hạn chờ các thao tác mạng; không phải deadline tổng tuyệt đối |
| `params` | Query string |
| `json` | Body dạng JSON |
| `data`, `files` | Form hoặc file multipart |
| `response.status_code` | HTTP status nhận được |
| `response.json()` | Đọc body JSON nếu có |
| `response.text` | Body dạng chuỗi |
| `response.raise_for_status()` | Raise `HTTPStatusError` khi response không phải 2xx |

### 12.3. Xử lý lỗi khi gọi server khác

```python
async def get_catalog(client: httpx.AsyncClient, user_id: int):
    try:
        response = await client.get("/internal/catalog", params={"userId": user_id})
        response.raise_for_status()
        return response.json()
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="ManagementServer timeout")
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="ManagementServer unavailable")
    except httpx.HTTPStatusError:
        raise HTTPException(status_code=502, detail="ManagementServer returned an error")
    except ValueError:
        raise HTTPException(status_code=502, detail="Invalid response from ManagementServer")
```

Đây là ánh xạ lỗi tổng quát. Khi đã chốt hợp đồng API, có thể chuyển tiếp các lỗi nghiệp vụ phù hợp (404, 409...) thay vì gom tất cả về 502. Không trả nguyên văn nội dung lỗi nhạy cảm của upstream. Với 204, không gọi `.json()`. Không tự retry các lệnh thay đổi trạng thái nếu chưa có cơ chế chống lặp.

## 13. def, async def, Middleware và tác vụ nền

### 13.1. Đồng bộ và bất đồng bộ

```python
@app.get("/sync")
def sync_api():
    return {"type": "sync"}

@app.get("/async")
async def async_api():
    return {"type": "async"}
```

- Endpoint `def`: FastAPI chạy trong thread pool; phù hợp với hàm blocking đồng bộ.
- Endpoint `async def`: chạy trên event loop; dùng `await` với HTTPX AsyncClient hoặc các API async khác.
- Hàm tiện ích `def` được gọi trực tiếp trong một `async def` không tự được chuyển sang thread pool.

Nếu endpoint cần vừa chạy inference CPU (đồng bộ) vừa gọi HTTP async:

```python
from starlette.concurrency import run_in_threadpool

@app.post("/predict")
async def predict(dto: PredictRequest, request: Request):
    result = await run_in_threadpool(request.app.state.predictor.predict, dto.text)
    return result
```

Ví dụ trên giả định đã khởi tạo `predictor` có phương thức `predict` trong lifespan. Thread pool giúp không chặn event loop, nhưng không đảm bảo tăng tốc tính toán. Nếu predictor hoặc VnCoreNLP không an toàn khi chạy đồng thời, cần giới hạn concurrency hoặc dùng lock phù hợp; đo CPU/RAM trước khi tăng worker.

### 13.2. Middleware

```python
from time import perf_counter
from fastapi import Request

@app.middleware("http")
async def logger(request: Request, call_next):
    start = perf_counter()
    response = await call_next(request)
    response.headers["X-Process-Time"] = str(perf_counter() - start)
    print(request.method, request.url.path, response.status_code)
    return response
```

`call_next(request)` chuyển request đến lớp tiếp theo. Middleware thích hợp cho logging, đo thời gian và header chung. Kiểm tra Internal Key bằng dependency đã đủ cho các endpoint nội bộ; không cần thêm middleware xác thực trùng lặp.

FastAPI hỗ trợ `app.add_middleware(CORSMiddleware, allow_origins=..., allow_methods=..., allow_headers=...)`. Server-to-server không bị browser CORS kiểm soát, vì vậy không cần cấu hình CORS nếu chỉ ManagementServer gọi FastAPI.

### 13.3. BackgroundTasks

```python
from fastapi import BackgroundTasks

def write_log(message: str):
    print(message)

@app.post("/task", status_code=202)
def create_task(background_tasks: BackgroundTasks):
    background_tasks.add_task(write_log, "Task accepted")
    return {"status": "accepted"}
```

Tác vụ chạy sau khi gửi response, không phải hàng đợi bền vững. Không dùng để báo đã điều khiển thiết bị thành công khi chưa nhận ACK. Tác vụ dài, cần retry hoặc chịu được restart có thể cần worker/queue riêng.

## 14. Ví dụ main.py hoàn chỉnh cho Internal Server

Đây là mẫu chạy độc lập, gom những cú pháp cần thiết trong một file. Cần cấu hình `.env` theo mục 10 trước khi chạy. Endpoint `predict` chỉ là stub minh họa; chưa tích hợp PhoBERT. Endpoint catalog minh họa cách gọi ManagementServer, cần thay URL cho đúng hợp đồng thực tế.

```python
import os
import secrets
from contextlib import asynccontextmanager

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request
from fastapi.security import APIKeyHeader
from pydantic import BaseModel, Field

load_dotenv()

INTERNAL_KEY = os.getenv("INTERNAL_KEY", "")
MANAGEMENT_SERVER_URL = os.getenv("MANAGEMENT_SERVER_URL", "")
IS_DEVELOPMENT = os.getenv("APP_ENV", "production") == "development"

if len(INTERNAL_KEY.encode("utf-8")) < 32 or not INTERNAL_KEY.isascii() or any(ord(c) < 33 or ord(c) > 126 for c in INTERNAL_KEY):
    raise RuntimeError("INTERNAL_KEY phải có ít nhất 32 ký tự ASCII in được, không có khoảng trắng")

if not MANAGEMENT_SERVER_URL:
    raise RuntimeError("Thiếu MANAGEMENT_SERVER_URL")

internal_key_header = APIKeyHeader(name="X-Internal-Key", auto_error=False)


def verify_internal_key(key: str | None = Depends(internal_key_header)):
    if key is None or not secrets.compare_digest(key.encode("utf-8"), INTERNAL_KEY.encode("utf-8")):
        raise HTTPException(status_code=401, detail="Invalid internal key", headers={"WWW-Authenticate": "APIKey"})


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with httpx.AsyncClient(
        base_url=MANAGEMENT_SERVER_URL,
        headers={"X-Internal-Key": INTERNAL_KEY},
        timeout=httpx.Timeout(10.0, connect=3.0),
        follow_redirects=False
    ) as client:
        app.state.management_client = client
        # Load predictor/model tại đây khi tích hợp NLP thực tế.
        try:
            yield
        finally:
            del app.state.management_client


app = FastAPI(
    title="NLP Internal Server",
    version="1.0.0",
    lifespan=lifespan,
    dependencies=[Depends(verify_internal_key)],
    docs_url="/docs" if IS_DEVELOPMENT else None,
    redoc_url="/redoc" if IS_DEVELOPMENT else None,
    openapi_url="/openapi.json" if IS_DEVELOPMENT else None
)

router = APIRouter(prefix="/internal", tags=["Internal"])


class PredictRequest(BaseModel):
    userId: int = Field(gt=0)
    text: str = Field(min_length=1, max_length=500)


class PredictResponse(BaseModel):
    userId: int
    text: str
    status: str


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/predict", response_model=PredictResponse)
def predict(dto: PredictRequest):
    # Stub: chưa phân tích intent, tags hay thời gian.
    return {"userId": dto.userId, "text": dto.text, "status": "demo_only"}


@router.get("/catalog/{user_id}")
async def get_catalog(user_id: int, request: Request):
    if user_id <= 0:
        raise HTTPException(status_code=400, detail="Invalid user ID")

    client = request.app.state.management_client

    try:
        # Thay đường dẫn này bằng endpoint Internal thật của ManagementServer.
        response = await client.get("/internal/catalog", params={"userId": user_id})
        response.raise_for_status()
        return response.json()
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="ManagementServer timeout")
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="ManagementServer unavailable")
    except httpx.HTTPStatusError:
        raise HTTPException(status_code=502, detail="ManagementServer returned an error")
    except ValueError:
        raise HTTPException(status_code=502, detail="Invalid response from ManagementServer")


app.include_router(router)
```

Mẫu dùng key ASCII do `token_urlsafe()` tạo, nghiêm ngặt hơn điều kiện tối thiểu 32 byte trong tài liệu Registry. Không tự động tạo key khi startup: hai server phải dùng cùng giá trị đã cấp. Nếu thiếu key hoặc URL, chương trình dừng thay vì khởi động với cấu hình không an toàn.

## 15. Kiểm thử

### 15.1. Swagger và PowerShell

Chạy server theo mục 2. Với `APP_ENV=development`, mở `/docs`, chọn Authorize và nhập Internal Key (không thêm tiền tố Bearer).

Gán key thật vào biến môi trường PowerShell `$env:INTERNAL_KEY` trước khi chạy ví dụ dưới (PowerShell không tự đọc `.env`):

```powershell
# Không có key: 401
curl.exe -i http://127.0.0.1:8000/internal/health

# Key sai: 401
curl.exe -i -H "X-Internal-Key: wrong" http://127.0.0.1:8000/internal/health

# Key đúng: 200
curl.exe -i -H "X-Internal-Key: $env:INTERNAL_KEY" http://127.0.0.1:8000/internal/health

# POST JSON bằng PowerShell
$headers = @{ "X-Internal-Key" = $env:INTERNAL_KEY }
$body = @{ userId = 1; text = "Bật đèn phòng khách" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://127.0.0.1:8000/internal/predict" -Method Post -Headers $headers -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
```

### 15.2. TestClient

Ví dụ `test_main.py` (cấu hình env giả chỉ phục vụ test, không gọi ManagementServer thật):

```python
import os
from fastapi.testclient import TestClient

os.environ["INTERNAL_KEY"] = "test-key-only-0123456789-abcdefghijk"
os.environ["MANAGEMENT_SERVER_URL"] = "http://management.test"
os.environ["APP_ENV"] = "production"

from main import app, INTERNAL_KEY


def test_internal_api():
    headers = {"X-Internal-Key": INTERNAL_KEY}

    with TestClient(app) as client:
        assert client.get("/internal/health").status_code == 401
        assert client.get("/internal/health", headers={"X-Internal-Key": "wrong"}).status_code == 401
        assert client.get("/internal/health", headers=headers).status_code == 200
        assert client.post("/internal/predict", headers=headers, json={"userId": 1, "text": "Bật đèn"}).status_code == 200
        assert client.post("/internal/predict", headers=headers, json={"userId": 0, "text": ""}).status_code == 422
        assert client.get("/docs").status_code == 404
```

Chạy `python -m pytest -q`. Dùng `with TestClient(app)` để kích hoạt startup/shutdown.

Cần kiểm thử thêm khi tích hợp thực tế: ManagementServer nhận đúng header; upstream sai key; timeout; không kết nối được; response JSON sai; người dùng không sở hữu thiết bị; request lặp và ACK đến trễ nếu liên quan điều khiển MQTT.

## 16. Bảng tra cứu nhanh

| NestJS | FastAPI / Python |
|---|---|
| `NestFactory.create()` | `FastAPI()` |
| `app.listen()` | Uvicorn |
| `@Controller()` | `APIRouter()` (gần tương đương nhóm route) |
| `@Get()`, `@Post()`... | `@router.get()`, `@router.post()`... |
| `@Param()`, `@Query()`, `@Body()` | `Path()`, `Query()`, `Body()` |
| `@Headers()`, `@Req()` | `Header()`, `Request` |
| DTO | Pydantic `BaseModel`, `Field()` |
| Guard / DI | `Depends()`, `APIKeyHeader()` |
| Middleware | `@app.middleware("http")` |
| Exception Filter | `@app.exception_handler()` |
| Lifecycle Hooks | `lifespan` |
| HTTP client | `httpx.Client`, `httpx.AsyncClient` |

Các API khác có thể tra cứu khi cần: `WebSocket`, `@app.websocket()`, `UploadFile`, `Form`, `File`, `app.mount()`, `BackgroundTasks`, `TestClient`, `app.add_exception_handler()`.

## 17. Tài liệu tham khảo

- FastAPI API Reference: https://fastapi.tiangolo.com/reference/
- Request parameters: https://fastapi.tiangolo.com/reference/parameters/
- Pydantic models: https://docs.pydantic.dev/latest/concepts/models/
- APIRouter: https://fastapi.tiangolo.com/reference/apirouter/
- Dependencies: https://fastapi.tiangolo.com/reference/dependencies/
- Security tools (APIKeyHeader): https://fastapi.tiangolo.com/reference/security/
- Response model: https://fastapi.tiangolo.com/tutorial/response-model/
- Lifespan: https://fastapi.tiangolo.com/advanced/events/
- Async/await: https://fastapi.tiangolo.com/async/
- Middleware: https://fastapi.tiangolo.com/tutorial/middleware/
- Testing: https://fastapi.tiangolo.com/tutorial/testing/
- HTTPX: https://www.python-httpx.org/async/ và https://www.python-httpx.org/api/
- Uvicorn settings: https://www.uvicorn.org/settings/
- Tài liệu dự án: `Device_Registry_API_Documentation.md`, mục 2.2 (Internal Key); `server_nlp.docx`, giai đoạn 9 (load model khi server khởi động).
