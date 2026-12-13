# KIẾN THỨC NESTJS, PRISMA, SWAGGER VÀ AXIOS

# 1. EXCEPTION VÀ PRISMA ERROR

## 1.1. Các Exception trong NestJS

| Exception | HTTP | Ý nghĩa |
|---|---|---|
| BadRequestException | 400 | Dữ liệu đầu vào không hợp lệ |
| UnauthorizedException | 401 | Chưa xác thực, JWT không hợp lệ |
| ForbiddenException | 403 | Không có quyền thực hiện |
| NotFoundException | 404 | Không tìm thấy tài nguyên |
| ConflictException | 409 | Xung đột dữ liệu, vi phạm UNIQUE |
| UnprocessableEntityException | 422 | Dữ liệu đúng định dạng nhưng không đáp ứng nghiệp vụ |
| InternalServerErrorException | 500 | Lỗi xử lý bên trong Server |
| BadGatewayException | 502 | Phản hồi không hợp lệ từ Server khác |
| ServiceUnavailableException | 503 | Dịch vụ tạm thời không khả dụng |
| GatewayTimeoutException | 504 | Server khác phản hồi quá hạn |

Đối với lỗi 429 (Too Many Requests), sử dụng:

```typescript
throw new HttpException("Too many requests", HttpStatus.TOO_MANY_REQUESTS);
```

Hoặc sử dụng `ThrottlerException` từ `@nestjs/throttler`.


## 1.2. Các mã lỗi của Prisma

Prisma có hệ thống mã lỗi riêng, không phải HTTP Status Code.

| Mã lỗi | Ý nghĩa |
|---|---|
| P1000 | Sai tài khoản hoặc mật khẩu Database |
| P1001 | Không kết nối được Database |
| P1002 | Kết nối Database quá thời gian chờ |
| P1012 | Cấu hình hoặc Schema không hợp lệ |
| P2000 | Dữ liệu vượt quá độ dài cho phép |
| P2002 | Vi phạm ràng buộc UNIQUE |
| P2003 | Vi phạm ràng buộc Foreign Key |
| P2011 | Vi phạm ràng buộc NOT NULL |
| P2024 | Hết thời gian chờ lấy kết nối Database |
| P2025 | Không tìm thấy bản ghi cần thiết để thực hiện thao tác |
| P2034 | Xung đột ghi dữ liệu hoặc deadlock trong Transaction |


## 1.3. Các kiểu lỗi của Prisma

| Kiểu lỗi | Ý nghĩa | Mã lỗi |
|---|---|---|
| PrismaClientKnownRequestError | Lỗi truy vấn đã biết | error.code |
| PrismaClientInitializationError | Lỗi khởi tạo Prisma Client | error.errorCode |
| PrismaClientUnknownRequestError | Lỗi truy vấn chưa xác định | Không có |
| PrismaClientValidationError | Tham số truy vấn không hợp lệ | Không có |
| PrismaClientRustPanicError | Lỗi nghiêm trọng của Rust Query Engine | Không có |


---

# 2. EXECUTION CONTEXT VÀ REFLECTOR

## 2.1. ExecutionContext

ExecutionContext cung cấp thông tin về ngữ cảnh thực thi hiện tại.
Thường được sử dụng trong Guard và Interceptor.

| Phương thức | Ý nghĩa |
|---|---|
| context.getClass() | Class Controller đang được gọi |
| context.getHandler() | Phương thức Controller đang được gọi |
| context.getType() | Loại ngữ cảnh: HTTP, RPC, WebSocket |
| context.getArgs() | Mảng các đối số của ngữ cảnh thực thi |
| context.getArgByIndex(index) | Đối số tại vị trí index |
| context.switchToHttp() | Chuyển sang ngữ cảnh HTTP |
| context.switchToRpc() | Chuyển sang ngữ cảnh RPC |
| context.switchToWs() | Chuyển sang ngữ cảnh WebSocket |

Các phương thức của `context.switchToHttp()`:

| Phương thức | Ý nghĩa |
|---|---|
| getRequest() | Lấy HTTP Request |
| getResponse() | Lấy HTTP Response |
| getNext() | Lấy hàm next của HTTP Adapter, nếu có |

Ví dụ:

```typescript
const request = context.switchToHttp().getRequest();
const response = context.switchToHttp().getResponse();

const controller = context.getClass();
const handler = context.getHandler();
```


## 2.2. Reflector

Reflector được sử dụng để đọc metadata được khai báo trên Controller hoặc phương thức Controller.

| Phương thức | Chức năng |
|---|---|
| get() | Đọc metadata của một đối tượng |
| getAll() | Đọc metadata của nhiều đối tượng |
| getAllAndOverride() | Lấy metadata đầu tiên khác undefined theo thứ tự ưu tiên |
| getAllAndMerge() | Gộp metadata từ nhiều đối tượng |

Ví dụ khai báo metadata:

```typescript
@SetMetadata("roles", ["admin"])
```

Đọc metadata trong Guard:

```typescript
const roles = this.reflector.getAllAndOverride<string[]>(
    "roles",
    [context.getHandler(), context.getClass()]
);
```

Trong ví dụ trên, metadata của phương thức được ưu tiên hơn metadata của Controller.


---

# 3. SWAGGER

## 3.1. Các Swagger Decorator thường dùng

| Decorator | Chức năng |
|---|---|
| @ApiTags() | Phân nhóm API |
| @ApiOperation() | Mô tả chức năng API |
| @ApiResponse() | Mô tả Response |
| @ApiParam() | Mô tả Path Parameter |
| @ApiQuery() | Mô tả Query Parameter |
| @ApiBody() | Mô tả Request Body |
| @ApiHeader() | Mô tả Request Header |
| @ApiBearerAuth() | Khai báo xác thực Bearer Token |
| @ApiProperty() | Mô tả thuộc tính bắt buộc trong DTO |
| @ApiPropertyOptional() | Mô tả thuộc tính không bắt buộc trong DTO |
| @ApiConsumes() | Khai báo kiểu nội dung Request |
| @ApiProduces() | Khai báo kiểu nội dung Response |
| @ApiExcludeEndpoint() | Ẩn một API khỏi Swagger |
| @ApiExcludeController() | Ẩn toàn bộ Controller khỏi Swagger |


## 3.2. @ApiOperation()

Mô tả thông tin và chức năng của API.

```typescript
@ApiOperation({
    summary: 'Tạo thiết bị',
    description: 'Tạo thiết bị mới thuộc sở hữu của người dùng'
})
```

| Thuộc tính | Ý nghĩa |
|---|---|
| summary | Mô tả ngắn |
| description | Mô tả chi tiết |
| operationId | Định danh của API |
| deprecated | Đánh dấu API đã lỗi thời |
| tags | Nhóm của API |
| externalDocs | Tài liệu tham khảo bên ngoài |


## 3.3. @ApiResponse()

Mô tả dữ liệu và trạng thái phản hồi của API.

```typescript
@ApiResponse({
    status: 200,
    description: 'Lấy thiết bị thành công',
    type: DeviceResponseDto,
    isArray: true
})
```

Hoặc mô tả Response bằng JSON mẫu:

```typescript
@ApiResponse({
    status: 200,
    description: 'Xóa thiết bị thành công',
    schema: {
        example: {message: "Xóa thiết bị thành công"}
    }
})
```

| Thuộc tính | Ý nghĩa |
|---|---|
| status | HTTP Status Code |
| description | Mô tả phản hồi |
| type | Kiểu dữ liệu trả về |
| isArray | Dữ liệu trả về có phải mảng không |
| schema | Tự định nghĩa cấu trúc Response |
| headers | Các Header của Response |
| content | Nội dung Response theo Media Type |


## 3.4. @ApiParam()

Mô tả tham số trên đường dẫn URL.

Ví dụ: GET /device/12

```typescript
@ApiParam({
    name: 'id',
    type: 'integer',
    required: true,
    example: 12,
    description: 'ID của thiết bị'
})
```

| Thuộc tính | Ý nghĩa |
|---|---|
| name | Tên tham số |
| type | Kiểu dữ liệu |
| required | Bắt buộc hay không (Path Parameter luôn bắt buộc) |
| example | Giá trị ví dụ |
| description | Mô tả tham số |
| enum | Tập giá trị được khai báo |


## 3.5. @ApiQuery()

Mô tả Query Parameter.

Ví dụ: GET /device?page=1&limit=10

```typescript
@ApiQuery({
    name: 'page',
    type: 'integer',
    required: false,
    example: 1,
    description: 'Số trang'
})
```

Các thuộc tính tương tự `@ApiParam()`.


## 3.6. @ApiBody()

Mô tả cấu trúc Request Body.

```typescript
@ApiBody({
    type: CreateDeviceDto,
    required: true,
    description: 'Thông tin thiết bị cần tạo'
})
```

| Thuộc tính | Ý nghĩa |
|---|---|
| type | Class DTO |
| required | Body có bắt buộc không |
| description | Mô tả Body |
| isArray | Body có phải mảng không |
| schema | Tự định nghĩa cấu trúc Body |
| examples | Các mẫu dữ liệu đầu vào |


## 3.7. @ApiProperty() và @ApiPropertyOptional()

Mô tả các thuộc tính bên trong DTO.

- @ApiProperty(): Mặc định thuộc tính bắt buộc.
- @ApiPropertyOptional(): Thuộc tính không bắt buộc.

Ví dụ:

```typescript
@ApiProperty({
    type: String,
    example: 'Đèn phòng khách',
    description: 'Tên thiết bị',
    minLength: 1,
    maxLength: 150
})
deviceName!: string;
```

| Thuộc tính | Ý nghĩa |
|---|---|
| type | Kiểu dữ liệu |
| example | Giá trị ví dụ |
| description | Mô tả thuộc tính |
| required | Bắt buộc hay không |
| default | Giá trị mặc định |
| nullable | Có chấp nhận null không |
| enum | Tập giá trị cho phép |
| isArray | Có phải mảng không |
| minLength | Độ dài chuỗi tối thiểu |
| maxLength | Độ dài chuỗi tối đa |
| minimum | Giá trị số tối thiểu |
| maximum | Giá trị số tối đa |
| minItems | Số phần tử mảng tối thiểu |
| maxItems | Số phần tử mảng tối đa |


## 3.8. Lưu ý

Swagger Decorator chỉ có chức năng mô tả tài liệu API, không trực tiếp thực thi các chức năng bên dưới.

| Thành phần | Chức năng thực tế |
|---|---|
| Guard | Xác thực và phân quyền |
| class-validator | Khai báo điều kiện Validation |
| ValidationPipe | Thực thi Validation dữ liệu đầu vào |
| Exception | Trả về lỗi HTTP |
| @HttpCode() | Thay đổi HTTP Status Code thành công |


---

# 4. AXIOS - GỌI HTTP API TỚI SERVER KHÁC

## 4.1. Cài đặt

Axios là thư viện gửi HTTP Request tới Server khác.

```bash
npm install axios
```

Sử dụng Axios trực tiếp không cần HttpModule hay HttpService của NestJS.


## 4.2. Định nghĩa kiểu dữ liệu trả về

File `dto/resultNlp.dto.ts`:

```typescript
export interface ExtractTagsDto
{
    tags: string[];
}

export interface ParseCommandDto
{
    intent: string;
    tags: string[];
    schedule: {
        delay: number | null;
        duration: number | null;
        scheduledStartAt: number | null;
        scheduledEndAt: number | null;
    };
}
```

Interface mô tả cấu trúc dữ liệu Server trả về, giúp TypeScript kiểm tra kiểu và gợi ý code, nhưng không thực hiện validation tại runtime.


## 4.3. Khởi tạo Axios Client và gọi API

File `.env`:

```env
NLP_SERVER_URL=http://localhost:8000
NLP_SERVER_TIMEOUT=10000
INTERNAL_KEY=your-secret-key
```

File `nlp-client.service.ts`:

```typescript
import { BadRequestException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios, { AxiosInstance } from "axios";
import { ExtractTagsDto, ParseCommandDto } from "./dto/resultNlp.dto";

@Injectable()
export class NlpClientService
{
    private readonly client: AxiosInstance;

    constructor(configService: ConfigService)
    {
        this.client = axios.create({
            baseURL: configService.get<string>("NLP_SERVER_URL", "http://localhost:8000"),
            timeout: Number(configService.get("NLP_SERVER_TIMEOUT", 10000)),
            headers: {
                "Content-Type": "application/json",
                "Internal-Key": configService.getOrThrow<string>("INTERNAL_KEY")
            }
        });
    }

    // 1. Trích xuất Tags
    async extractTags(description: string): Promise<ExtractTagsDto>
    {
        if(!description?.trim()) throw new BadRequestException("Dữ liệu không hợp lệ");

        const response = await this.client.post<ExtractTagsDto>("/extract-tags", {text: description.trim()});
        return response.data;
    }

    // 2. Phân tích câu lệnh tự nhiên
    async parseCommand(naturalCommand: string): Promise<ParseCommandDto>
    {
        if(!naturalCommand?.trim()) throw new BadRequestException("Dữ liệu không hợp lệ");

        const response = await this.client.post<ParseCommandDto>("/parse-command", {text: naturalCommand.trim()});
        return response.data;
    }
}
```

| Thành phần | Ý nghĩa |
|---|---|
| AxiosInstance | Kiểu dữ liệu của Axios Client |
| axios.create() | Khởi tạo Client với cấu hình dùng chung |
| baseURL | Địa chỉ gốc của Server |
| timeout | Thời gian chờ Request tối đa (ms) |
| headers | HTTP Header mặc định |
| Content-Type | Định dạng Request Body |
| Internal-Key | Custom Header dùng để xác thực giữa hai Server |
| post<T>() | Quy định kiểu dữ liệu của response.data |
| Promise<T> | Quy định kiểu trả về của phương thức async |

`axios.create()` chỉ khởi tạo Client, chưa gửi HTTP Request.


## 4.4. Các phương thức gọi API

```typescript
this.client.get(url, config);
this.client.post(url, data, config);
this.client.put(url, data, config);
this.client.patch(url, data, config);
this.client.delete(url, config);
```

- url: Đường dẫn API.
- data: Request Body.
- config: Cấu hình riêng của Request (không bắt buộc).

Ví dụ:

```typescript
// GET có Query Parameters
await this.client.get("/device", {params: {userId: 1, page: 2}});

// POST có Request Body
await this.client.post("/parse-command", {text: "Bật đèn"});

// POST có thêm Header
await this.client.post("/parse-command", {text: "Bật đèn"}, {
    headers: {"Authorization": `Bearer ${token}`}
});
```

### Các thuộc tính của Response

| Thuộc tính | Ý nghĩa |
|---|---|
| response.data | Response Body |
| response.status | HTTP Status Code |
| response.headers | Response Headers |
| response.config | Cấu hình Request đã gửi |


## 4.5. Xử lý lỗi Axios

Mặc định Axios ném lỗi khi không kết nối được Server, vượt quá Timeout hoặc nhận HTTP Status Code ngoài khoảng 200 - 299.

Có thể bổ sung try-catch vào phương thức gọi API:

```typescript
try
{
    const response = await this.client.post<ParseCommandDto>("/parse-command", {text: naturalCommand});
    return response.data;
}
catch(error)
{
    if(axios.isAxiosError(error))
    {
        if(error.code == "ECONNABORTED" || error.code == "ETIMEDOUT")
            throw new GatewayTimeoutException("Server phản hồi quá chậm");

        if(error.request && !error.response)
            throw new ServiceUnavailableException("Không nhận được phản hồi từ Server");

        throw new BadGatewayException("Gọi API tới Server thất bại");
    }

    throw error;
}
```

Các Exception trên được import từ `@nestjs/common`.

| Thuộc tính | Ý nghĩa |
|---|---|
| error.code | Mã lỗi |
| error.message | Nội dung lỗi |
| error.response?.status | HTTP Status Code của lỗi |
| error.response?.data | Response Body của lỗi |
| error.request | Request đã được tạo, nếu có |


## 4.6. Đăng ký Module và sử dụng

### a. Khai báo NlpClientModule

```typescript
import { Module } from "@nestjs/common";
import { NlpClientService } from "./nlp-client.service";

@Module({
    providers: [NlpClientService],
    exports: [NlpClientService]
})
export class NlpClientModule {}
```

Không cần import HttpModule.

Để sử dụng ConfigService, ConfigModule phải được import hoặc khai báo Global trong AppModule:

```typescript
ConfigModule.forRoot({isGlobal: true})
```

### b. Import NlpClientModule vào Module cần sử dụng

```typescript
@Module({
    imports: [PrismaModule, NlpClientModule],
    providers: [TagService],
    controllers: [TagController]
})
export class TagModule {}
```

### c. Inject và sử dụng trong Service

```typescript
constructor(
    private readonly prismaService: PrismaService,
    private readonly nlpClient: NlpClientService
){}
```

Trích xuất Tags:

```typescript
const result = await this.nlpClient.extractTags(dto.description);
const valueTags = result.tags;
```

Phân tích câu lệnh:

```typescript
const result = await this.nlpClient.parseCommand(dto.naturalCommand);

const intent = result.intent;
const tags = result.tags;
const schedule = result.schedule;
```

TypeScript tự suy luận kiểu dữ liệu của result từ kiểu trả về của phương thức.


## 4.7. Lưu ý

- Không cần khởi tạo lại Axios Client mỗi lần gọi API.
- Nên lưu URL, Timeout và Secret Key trong file .env.
- Tên endpoint, Request Body, Response Body và Custom Header phải thống nhất giữa hai Server.
- Server nhận phải tự kiểm tra Internal-Key.
- Interface và Generic không thực hiện validation dữ liệu thực tế.
- Nên gọi HTTP API bên ngoài Database Transaction.
- Sử dụng HTTPS khi truyền dữ liệu nhạy cảm qua mạng không đáng tin cậy.

# 5. Regex trong TypeScript

## 5.1. Cú pháp

Regex được tích hợp sẵn trong JavaScript/TypeScript, không cần import thư viện.

```typescript
const regex = /pattern/flags;
```

## 5.2. Nhóm ký hiệu nhận diện ký tự

| Ký hiệu | Ý nghĩa |
|---|---|
| `\d` | Một chữ số |
| `\D` | Một ký tự không phải chữ số |
| `\s` | Một ký tự khoảng trắng |
| `\S` | Một ký tự không phải khoảng trắng |
| `\w` | Chữ cái ASCII, chữ số hoặc dấu gạch dưới |
| `\W` | Ký tự không thuộc `\w` |
| `.` | Một ký tự bất kỳ, mặc định trừ xuống dòng |
| `[abc]` | Một trong các ký tự a, b, c |
| `[^abc]` | Ký tự không phải a, b, c |
| `[a-z]` | Một ký tự từ a đến z |
| `[0-9]` | Một chữ số từ 0 đến 9 |

## 5.3. Nhóm ký hiệu quy định số lần xuất hiện

| Ký hiệu | Ý nghĩa | Ví dụ |
|---|---|---|
| Không có | Chính xác một lần | `\d` |
| `*` | Không hoặc nhiều lần | `\d*` |
| `+` | Một hoặc nhiều lần | `\d+` |
| `?` | Không hoặc một lần | `\d?` |
| `{n}` | Chính xác n lần | `\d{2}` |
| `{n,}` | Ít nhất n lần | `\d{2,}` |
| `{n,m}` | Từ n đến m lần | `\d{2,4}` |

## 5.4. Nhóm ký hiệu gom nhóm và lựa chọn

| Ký hiệu | Ý nghĩa |
|---|---|
| `(abc)` | Gom nhóm và lưu kết quả |
| `(?:abc)` | Gom nhóm nhưng không lưu kết quả |
| `a\|b` | Khớp a hoặc b |
| `(?<name>abc)` | Gom nhóm và đặt tên |
| `\1` | Khớp lại nội dung của nhóm thứ nhất |

```typescript
const regex = /(\d+)\s*(giờ|phút|giây)/;
regex.exec("24 phút"); // ["24 phút", "24", "phút"]
```

## 5.5. Nhóm ký hiệu xác định vị trí

| Ký hiệu | Ý nghĩa |
|---|---|
| `^` | Bắt đầu chuỗi |
| `$` | Kết thúc chuỗi |
| `\b` | Ranh giới từ |
| `\B` | Không phải ranh giới từ |
| `(?=abc)` | Phía sau phải có abc |
| `(?!abc)` | Phía sau không được có abc |
| `(?<=abc)` | Phía trước phải có abc |
| `(?<!abc)` | Phía trước không được có abc |

```typescript
/^\d+$/       // Toàn bộ chuỗi là số
/^\d+/        // Bắt đầu bằng số
/\d+$/        // Kết thúc bằng số
/\d+(?= giờ)/ // Số đứng trước chữ giờ
```

## 5.6. Nhóm ký hiệu Escape

Dùng dấu `\` để tìm các ký tự đặc biệt theo nghĩa thông thường.

| Ký hiệu | Ý nghĩa |
|---|---|
| `\.` | Dấu chấm |
| `\+` | Dấu cộng |
| `\*` | Dấu sao |
| `\?` | Dấu hỏi |
| `\(` | Ngoặc tròn mở |
| `\)` | Ngoặc tròn đóng |
| `\\` | Dấu gạch chéo ngược |
| `\/` | Dấu gạch chéo |

## 5.7. Các Flags

| Flag | Ý nghĩa |
|---|---|
| `g` | Tìm tất cả kết quả |
| `i` | Không phân biệt chữ hoa, chữ thường |
| `m` | Xét bắt đầu và kết thúc từng dòng |
| `s` | Cho phép dấu chấm khớp cả xuống dòng |
| `u` | Chế độ Unicode |
| `y` | Bắt buộc khớp tại lastIndex |
| `d` | Trả về thêm vị trí của các nhóm khớp |

## 5.8. Các hàm của RegExp

### 5.8.1. test() - Kiểm tra có khớp hay không

```typescript
/\d+/.test("24 phút"); // true
/\d+/.test("abc");     // false
```

### 5.8.2. exec() - Lấy từng kết quả khớp kèm các nhóm

```typescript
const regex = /(\d+)\s*(giờ|phút)/g;
const text = "3 giờ 24 phút";

regex.exec(text); // ["3 giờ", "3", "giờ"]
regex.exec(text); // ["24 phút", "24", "phút"]
regex.exec(text); // null
```

## 5.9. Các hàm của String sử dụng Regex

### 5.9.1. match() - Lấy các kết quả khớp

```typescript
"3 giờ 24 phút".match(/\d+/g); // ["3", "24"]
```

### 5.9.2. matchAll() - Lấy tất cả kết quả kèm các nhóm

```typescript
const regex = /(\d+)\s*(giờ|phút)/g;
const text = "3 giờ 24 phút";

const matches = [...text.matchAll(regex)];

// [
//     ["3 giờ", "3", "giờ"],
//     ["24 phút", "24", "phút"]
// ]
```

Trong mỗi match:

- match[0]: Toàn bộ phần khớp.
- match[1]: Nhóm thứ nhất.
- match[2]: Nhóm thứ hai.
- match.index: Vị trí bắt đầu khớp.
- match.input: Chuỗi đầu vào.

### 5.9.3. search() - Tìm vị trí khớp đầu tiên

```typescript
"3 giờ 24 phút".search(/giờ/); // 2
"3 giờ 24 phút".search(/giây/); // -1
```

### 5.9.4. replace() - Thay thế phần khớp

```typescript
"3 giờ 24 phút".replace(/\d+/, "X");  // "X giờ 24 phút"
"3 giờ 24 phút".replace(/\d+/g, "X"); // "X giờ X phút"
```

### 5.9.5. replaceAll() - Thay thế tất cả phần khớp

```typescript
"3 giờ 24 phút".replaceAll(/\d+/g, "X"); // "X giờ X phút"
```

### 5.9.6. split() - Tách chuỗi

```typescript
"3 giờ 24 phút".split(/\s+/); // ["3", "giờ", "24", "phút"]
```

## 5.10. Lưu ý

- Regex không cần import thư viện.
- matchAll() trả về Iterator, dùng ... để chuyển thành mảng.
- matchAll() và replaceAll() yêu cầu flag g khi truyền Regex.
- match() có flag g không trả về các nhóm con.
- test() và exec() có flag g hoặc y sẽ cập nhật lastIndex.
- Nhóm không khớp sẽ trả về undefined.
- Dùng ^ và $ để kiểm tra toàn bộ chuỗi.
- Regex tìm kiếm có thể bỏ qua những phần dữ liệu không hợp lệ.
- Ký hiệu \b không nhận diện đầy đủ ranh giới từ tiếng Việt.


# 6. MQTT Publisher trong NestJS

## 6.1. Cài đặt thư viện

```bash
npm install @nestjs/microservices@11 mqtt
```

## 6.2. Cách 1: Sử dụng trực tiếp thư viện mqtt

### 6.2.1. Khai báo Module

```typescript
// mqttPublisher.module.ts
import { Module } from "@nestjs/common";
import { MqttPublisherService } from "./mqttPublisher.service";

@Module({
    providers: [MqttPublisherService],
    exports: [MqttPublisherService],
})
export class MqttPublisherModule {}
```

### 6.2.2. Khai báo Service

```typescript
// mqttPublisher.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { connect, MqttClient } from "mqtt";

@Injectable()
export class MqttPublisherService implements OnModuleInit, OnModuleDestroy
{
    private client!: MqttClient;

    constructor(private readonly configService: ConfigService) {}

    // 1. Khởi tạo MQTT Client
    onModuleInit()
    {
        this.client = connect(this.configService.getOrThrow<string>("MQTT_URL"), {
            username: this.configService.getOrThrow<string>("MQTT_USERNAME"),
            password: this.configService.getOrThrow<string>("MQTT_PASSWORD"),
            clientId: this.configService.getOrThrow<string>("MQTT_CLIENT_ID") + "-publisher",

            clean: true,
            reconnectPeriod: 2000,
            connectTimeout: 10000,
            keepalive: 30,
            queueQoSZero: false,
        });

        this.client.on("connect", () => {
            console.log("MQTT Publisher connected");
        });

        this.client.on("error", (error) => {
            console.error(error.message);
        });
    }

    // 2. Gửi message tới Broker
    async publish(topic: string, payload: object)
    {
        if (!this.client.connected)
            throw new ServiceUnavailableException("MQTT chưa kết nối");

        await this.client.publishAsync(topic, JSON.stringify(payload));
    }

    // 3. Ngắt kết nối khi Module bị hủy
    async onModuleDestroy()
    {
        await this.client.endAsync();
    }
}
```

- MqttClient: Class đại diện cho một MQTT Client.
- private client!: Khẳng định với TypeScript rằng client sẽ được khởi tạo sau.
- OnModuleInit: Interface quy định phương thức onModuleInit().
- OnModuleDestroy: Interface quy định phương thức onModuleDestroy().
- onModuleInit(): Được NestJS gọi khi khởi tạo Module.
- onModuleDestroy(): Được NestJS gọi khi ứng dụng thực hiện quá trình đóng.
- connect(): Hàm của thư viện mqtt dùng để tạo MQTT Client.
- JSON.stringify(): Chuyển Object thành chuỗi JSON để gửi qua MQTT.

### 6.2.3. connect() - Khởi tạo MQTT Client

Trong dự án, thông tin kết nối MQTT Broker được lưu trong file .env:

```env
MQTT_URL=mqtts://03fbc12347f1474da0ae09d7f1a9c894.s1.eu.hivemq.cloud:8883
MQTT_USERNAME=<username>
MQTT_PASSWORD=<password>
MQTT_CLIENT_ID=nestjs-week6-server
```

Sử dụng ConfigService để lấy các biến môi trường:

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { connect, MqttClient } from "mqtt";

@Injectable()
export class MqttPublisherService implements OnModuleInit, OnModuleDestroy
{
    private client!: MqttClient;

    constructor(private readonly configService: ConfigService) {}

    // 1. Khởi tạo MQTT Client
    onModuleInit()
    {
        this.client = connect(this.configService.getOrThrow<string>("MQTT_URL"), {
            username: this.configService.getOrThrow<string>("MQTT_USERNAME"),
            password: this.configService.getOrThrow<string>("MQTT_PASSWORD"),
            clientId: this.configService.getOrThrow<string>("MQTT_CLIENT_ID") + "-publisher",

            clean: true,
            reconnectPeriod: 2000,
            connectTimeout: 10000,
            keepalive: 30,
            queueQoSZero: false,
        });

        this.client.on("connect", () => {
            console.log("MQTT Publisher connected");
        });

        this.client.on("error", (error) => {
            console.error("MQTT Publisher error:", error.message);
        });
    }

    // 2. Publish message
    async publish(topic: string, payload: object)
    {
        if (!this.client.connected)
            throw new ServiceUnavailableException("MQTT Publisher chưa kết nối");

        await this.client.publishAsync(topic, JSON.stringify(payload), {
            qos: 0,
            retain: false,
        });
    }

    // 3. Ngắt kết nối
    async onModuleDestroy()
    {
        await this.client.endAsync();
    }
}
```

Lưu ý:

- mqtt://: Kết nối MQTT thông thường, không mã hóa TLS.
- mqtts://: Kết nối MQTT được mã hóa TLS.
- Port 1883: Port MQTT thông thường.
- Port 8883: Port MQTT sử dụng TLS.
- HiveMQ Cloud sử dụng mqtts:// và port 8883.
- Subscriber sử dụng clientId: nestjs-week6-server.
- Publisher sử dụng clientId: nestjs-week6-server-publisher.

### 6.2.4. publish() - Gửi message

Cú pháp:

```typescript
client.publish(topic, message, options, callback);
```

Ví dụ:

```typescript
client.publish("iot/esp32/v1/ABC/FROM_SV/command", JSON.stringify({
    command: "DEVICE_CONTROL_REQUEST"
}), {
    qos: 0,
    retain: false,
}, (error) => {
    if (error) console.error(error);
});
```

Các tham số:

- topic: Topic muốn gửi message.
- message: Nội dung message, thường là string hoặc Buffer.
- options: Các tùy chọn khi gửi message.
- callback: Hàm được gọi khi thao tác publish hoàn thành hoặc gặp lỗi.

### 6.2.5. publishAsync() - Gửi message sử dụng Promise

Tương tự publish() nhưng trả về Promise, có thể sử dụng async/await.

```typescript
await client.publishAsync(topic, message, options);
```

Ví dụ:

```typescript
await client.publishAsync("iot/esp32/v1/ABC/FROM_SV/command", JSON.stringify({
    command: "DEVICE_CONTROL_REQUEST"
}), {
    qos: 0,
    retain: false,
});
```

Nên sử dụng publishAsync() khi lập trình NestJS Service vì dễ kết hợp với async/await và xử lý Exception.

### 6.2.6. Các tùy chọn khi publish

```typescript
await client.publishAsync(topic, message, {
    qos: 1,
    retain: false,
});
```

QoS - Quality of Service:

| QoS | Ý nghĩa |
|---|---|
| 0 | At most once - Gửi tối đa một lần, không có xác nhận MQTT |
| 1 | At least once - Gửi ít nhất một lần, có thể trùng message |
| 2 | Exactly once - Đảm bảo chuyển giao đúng một lần ở cấp giao thức MQTT |

Retain:

- retain: true: Broker lưu message retained gần nhất của Topic để gửi cho Subscriber mới.
- retain: false: Không lưu message này dưới dạng retained message.

Đối với hệ thống điều khiển thiết bị:

- Nên đặt retain: false để tránh ESP32 nhận lại lệnh điều khiển cũ khi subscribe.
- Nếu sử dụng QoS 1, cần kiểm tra command_id để tránh thực hiện trùng lệnh.
- QoS mặc định là 0.
- Retain mặc định là false.
- QoS không đảm bảo thiết bị đã thực hiện lệnh thành công.

### 6.2.7. on() - Đăng ký lắng nghe sự kiện

Cú pháp:

```typescript
client.on(eventName, callback);
```

Ví dụ:

```typescript
client.on("connect", () => {
    console.log("Kết nối thành công");
});

client.on("reconnect", () => {
    console.log("Đang thử kết nối lại");
});

client.on("offline", () => {
    console.log("Client đang offline");
});

client.on("close", () => {
    console.log("Kết nối đã đóng");
});

client.on("error", (error) => {
    console.error(error.message);
});

client.on("message", (topic, message) => {
    console.log(topic);
    console.log(message.toString());
});
```

Các sự kiện thường dùng:

| Sự kiện | Thời điểm xảy ra |
|---|---|
| connect | Kết nối tới Broker thành công |
| reconnect | Client bắt đầu thử kết nối lại |
| offline | Client chuyển sang trạng thái offline |
| close | Kết nối bị đóng |
| error | Xảy ra lỗi |
| message | Nhận được MQTT message |
| packetsend | Gửi MQTT packet |
| packetreceive | Nhận MQTT packet |
| end | Client hoàn thành quá trình đóng |

### 6.2.8. once(), off() - Quản lý Event Listener

- on(): Lắng nghe sự kiện nhiều lần.
- once(): Chỉ lắng nghe sự kiện một lần.
- off(): Xóa một Event Listener đã đăng ký.
- removeAllListeners(): Xóa tất cả Listener của sự kiện được chỉ định.

```typescript
function handleConnect()
{
    console.log("Connected");
}

client.on("connect", handleConnect);
client.off("connect", handleConnect);

client.once("connect", () => {
    console.log("Chỉ chạy một lần");
});

client.removeAllListeners("connect");
```

### 6.2.9. Các thuộc tính kiểm tra trạng thái Client

```typescript
client.connected;
client.reconnecting;
client.disconnecting;
client.options;
```

| Thuộc tính | Ý nghĩa |
|---|---|
| connected | Client đang kết nối thành công |
| reconnecting | Client đang trong quá trình kết nối lại |
| disconnecting | Client đang trong quá trình ngắt kết nối |
| options | Cấu hình của MQTT Client |

Ví dụ:

```typescript
if (!client.connected)
    throw new ServiceUnavailableException("MQTT chưa kết nối");
```

### 6.2.10. reconnect() - Chủ động kết nối lại

```typescript
client.reconnect();
```

Thông thường không cần gọi thủ công vì đã cấu hình:

```typescript
reconnectPeriod: 2000
```

Client sẽ tự động thử kết nối lại khi mất kết nối.

### 6.2.11. end(), endAsync() - Ngắt kết nối

```typescript
client.end();
await client.endAsync();
```

Có thể truyền force = true để đóng kết nối ngay mà không chờ các message đang xử lý hoàn thành.

```typescript
client.end(true);
await client.endAsync(true);
```

Thường sử dụng trong onModuleDestroy().

```typescript
async onModuleDestroy()
{
    await this.client.endAsync();
}
```

Nếu muốn NestJS gọi các shutdown lifecycle hook khi nhận tín hiệu tắt ứng dụng, cần cấu hình trong main.ts:

```typescript
app.enableShutdownHooks();
```

### 6.2.12. subscribe(), subscribeAsync() - Đăng ký nhận message

MqttClient có thể vừa publish vừa subscribe.

```typescript
client.subscribe("iot/esp32/v1/+/FROM_ESP32/command");

await client.subscribeAsync("iot/esp32/v1/+/FROM_ESP32/command", {
    qos: 1,
});
```

Subscribe nhiều Topic:

```typescript
await client.subscribeAsync([
    "iot/esp32/v1/+/FROM_ESP32/command",
    "iot/esp32/v1/+/FROM_ESP32/configuration",
]);
```

Nhận message:

```typescript
client.on("message", (topic, message) => {
    const payload = JSON.parse(message.toString());

    console.log(topic);
    console.log(payload);
});
```

Cần xử lý lỗi JSON.parse() nếu message nhận được không đúng định dạng JSON.

### 6.2.13. unsubscribe(), unsubscribeAsync() - Hủy đăng ký Topic

```typescript
client.unsubscribe("iot/esp32/v1/+/FROM_ESP32/command");

await client.unsubscribeAsync([
    "iot/esp32/v1/+/FROM_ESP32/command",
    "iot/esp32/v1/+/FROM_ESP32/configuration",
]);
```

### 6.2.14. Sử dụng MqttPublisherService trong Module khác

```typescript
// device.module.ts
@Module({
    imports: [MqttPublisherModule],
    providers: [DeviceService],
})
export class DeviceModule {}
```

```typescript
// device.service.ts
@Injectable()
export class DeviceService
{
    constructor(private readonly mqttPublisherService: MqttPublisherService) {}

    async controlDevice()
    {
        await this.mqttPublisherService.publish(
            "iot/esp32/v1/ABC/FROM_SV/command",
            { command: "DEVICE_CONTROL_REQUEST" }
        );
    }
}
```

## 6.3. Cách 2: Sử dụng ClientsModule và emit()

### 6.3.1. Khai báo Module

```typescript
// mqttPublisher.module.ts
import { Module } from "@nestjs/common";
import { ClientsModule, Transport } from "@nestjs/microservices";
import { MqttPublisherService } from "./mqttPublisher.service";

@Module({
    imports: [ClientsModule.register([
        {
            name: "MQTT_PUBLISHER",
            transport: Transport.MQTT,
            options: {
                url: "mqtt://localhost:1883",
                clientId: "publisher",
            }
        }
    ])],
    providers: [MqttPublisherService],
    exports: [MqttPublisherService],
})
export class MqttPublisherModule {}
```

### 6.3.2. Khai báo Service

```typescript
// mqttPublisher.service.ts
import { Injectable, Inject } from "@nestjs/common";
import { ClientMqtt } from "@nestjs/microservices";
import { lastValueFrom } from "rxjs";

@Injectable()
export class MqttPublisherService
{
    constructor(@Inject("MQTT_PUBLISHER") private readonly client: ClientMqtt) {}

    async publish(topic: string, payload: object)
    {
        await lastValueFrom(this.client.emit(topic, payload));
    }
}
```

- ClientsModule: Đăng ký Client vào hệ thống Dependency Injection.
- ClientMqtt: MQTT Client do NestJS cung cấp.
- ClientProxy: Class cơ sở của ClientMqtt.
- emit(): Gửi message theo mô hình Event, trả về Observable.
- lastValueFrom(): Chuyển Observable thành Promise.
- connect(): Chủ động kết nối Client.
- close(): Đóng Client.
- NestJS quản lý kết nối; emit() tự kết nối nếu cần.

### 6.3.3. Định dạng dữ liệu khi sử dụng emit()

Payload đầu vào:

```json
{
    "command": "DEVICE_CONTROL_REQUEST"
}
```

Payload thực tế gửi đi theo định dạng mặc định của NestJS:

```json
{
    "pattern": "iot/esp32/v1/ABC/FROM_SV/command",
    "data": {
        "command": "DEVICE_CONTROL_REQUEST"
    }
}
```

Nếu muốn gửi JSON nguyên bản bằng emit(), cần cấu hình serializer phù hợp.

## 6.4. So sánh các cách

| Đặc điểm | Cách 1 | Cách 2 |
|---|---|---|
| Thư viện chính | mqtt | @nestjs/microservices |
| ClientsModule | Không | Có |
| Client sử dụng | MqttClient | ClientMqtt |
| Phương thức gửi | publishAsync() | emit() |
| Kiểu trả về | Promise | Observable |
| Quản lý kết nối | Tự quản lý | NestJS |
| JSON nguyên bản mặc định | Có | Không |
| Tùy chỉnh MQTT | Trực tiếp | Qua NestJS |
| Độ dễ sử dụng | Dễ | Phức tạp hơn |
| Phù hợp với ESP32 | Có | Cần tùy chỉnh |

## 6.5. Lưu ý

- MqttClient được cung cấp bởi thư viện mqtt.
- ClientMqtt được cung cấp bởi @nestjs/microservices.
- ClientProxy là class cơ sở của ClientMqtt, ClientTCP, ClientRedis, ...
- Một MqttClient có thể vừa publish vừa subscribe.
- Publisher và Subscriber sử dụng kết nối riêng thì phải có clientId khác nhau.
- JSON.stringify(): Chuyển Object thành chuỗi JSON.
- JSON.parse(): Chuyển chuỗi JSON thành Object.
## 6.6. Lựa chọn cho dự án

- MQTT Publisher: Sử dụng trực tiếp thư viện mqtt, kết hợp MqttClient và publishAsync().
- MQTT Subscriber: Sử dụng @nestjs/microservices, kết hợp app.connectMicroservice() và @EventPattern().
- Không sử dụng ClientsModule cho Publisher vì ESP32 yêu cầu JSON nguyên bản.
- Publisher và Subscriber sử dụng hai MQTT Client độc lập.

## 6.7. Tài liệu tham khảo

- MQTT.js: https://github.com/mqttjs/MQTT.js
- NestJS MQTT: https://docs.nestjs.com/v11/microservices/mqtt

# 7. Xây dựng WebSocket Module trong NestJS

Có 3 cách xây dựng WebSocket trong NestJS:

## 7.1. Cách 1: Sử dụng Socket.IO kết hợp NestJS Gateway

### B1. Cài đặt thư viện

```bash
npm install @nestjs/websockets@11 @nestjs/platform-socket.io@11 socket.io
```

- socket.io: Thư viện thực hiện giao tiếp hai chiều giữa Client và Server.
- @nestjs/platform-socket.io: Adapter tích hợp Socket.IO vào NestJS.
- @nestjs/websockets: Cung cấp các decorator và interface để xây dựng Gateway.

### B2. Tạo websocket.gateway.ts

```typescript
import { WebSocketGateway, WebSocketServer, SubscribeMessage, ConnectedSocket, MessageBody } from "@nestjs/websockets";
import { Server, Socket } from "socket.io";

@WebSocketGateway()
export class WebsocketGateway
{
    @WebSocketServer()
    server!: Server;

    handleConnection(client: Socket)
    {
        console.log("Connected:", client.id);
    }

    handleDisconnect(client: Socket)
    {
        console.log("Disconnected:", client.id);
    }

    @SubscribeMessage("message")
    handleMessage(@ConnectedSocket() client: Socket, @MessageBody() payload: any)
    {
        console.log(payload);
        client.emit("response", {message: "Đã nhận dữ liệu"});
    }

    sendToClient(socketId: string, event: string, payload: object)
    {
        this.server.to(socketId).emit(event, payload);
    }
}
```

### B3. Tạo websocket.module.ts

```typescript
import { Module } from "@nestjs/common";
import { WebsocketGateway } from "./websocket.gateway";

@Module({
    providers: [WebsocketGateway],
    exports: [WebsocketGateway]
})
export class WebsocketModule {}
```

### B4. Import WebsocketModule vào AppModule

Không cần cấu hình thêm trong main.ts vì NestJS mặc định sử dụng Socket.IO Adapter.

## 7.2. Cách 2: Sử dụng WebSocket thuần (ws) kết hợp NestJS Gateway

### B1. Cài đặt thư viện

```bash
npm install @nestjs/websockets@11 @nestjs/platform-ws@11 ws
npm install -D @types/ws
```

- ws: Thư viện triển khai giao thức WebSocket thuần.
- @nestjs/platform-ws: Adapter tích hợp ws vào NestJS.
- @nestjs/websockets: Cung cấp decorator và interface để xây dựng Gateway.

### B2. Cấu hình main.ts

```typescript
import { WsAdapter } from "@nestjs/platform-ws";

// Sau khi khởi tạo app
app.useWebSocketAdapter(new WsAdapter(app));
```

### B3. Tạo websocket.gateway.ts

```typescript
import { WebSocketGateway, WebSocketServer, SubscribeMessage, ConnectedSocket, MessageBody } from "@nestjs/websockets";
import { WebSocketServer as WsServer, WebSocket } from "ws";

@WebSocketGateway()
export class WebsocketGateway
{
    @WebSocketServer()
    server!: WsServer;

    handleConnection(client: WebSocket)
    {
        console.log("Client connected");
    }

    handleDisconnect(client: WebSocket)
    {
        console.log("Client disconnected");
    }

    @SubscribeMessage("message")
    handleMessage(@ConnectedSocket() client: WebSocket, @MessageBody() payload: any)
    {
        console.log(payload);

        client.send(JSON.stringify({
            event: "response",
            data: {message: "Đã nhận dữ liệu"}
        }));
    }

    sendToClient(client: WebSocket, event: string, payload: object)
    {
        if(client.readyState === WebSocket.OPEN)
        {
            client.send(JSON.stringify({event: event, data: payload}));
        }
    }
}
```

Client gửi message theo cấu trúc mặc định của WsAdapter:

```json
{
    "event": "message",
    "data": {
        "message": "Hello Server"
    }
}
```

### B4. Tạo websocket.module.ts

```typescript
import { Module } from "@nestjs/common";
import { WebsocketGateway } from "./websocket.gateway";

@Module({
    providers: [WebsocketGateway],
    exports: [WebsocketGateway]
})
export class WebsocketModule {}
```

### B5. Import WebsocketModule vào AppModule

Cách này sử dụng WebSocket thuần, không có sẵn Room, socketId và cơ chế tự động kết nối lại như Socket.IO.

## 7.3. Cách 3: Sử dụng trực tiếp Socket.IO, không thông qua NestJS Gateway

### B1. Cài đặt thư viện

```bash
npm install socket.io
```

### B2. Tạo websocket.service.ts

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { Server, Socket } from "socket.io";

@Injectable()
export class WebsocketService implements OnModuleInit, OnModuleDestroy
{
    private server!: Server;

    onModuleInit()
    {
        this.server = new Server(3001);

        this.server.on("connection", (client: Socket) => {
            console.log("Connected:", client.id);

            client.on("message", (payload) => {
                console.log(payload);
                client.emit("response", {message: "Đã nhận dữ liệu"});
            });

            client.on("disconnect", () => {
                console.log("Disconnected:", client.id);
            });
        });
    }

    sendToClient(socketId: string, event: string, payload: object)
    {
        this.server.to(socketId).emit(event, payload);
    }

    async onModuleDestroy()
    {
        await this.server.close();
    }
}
```

### B3. Tạo websocket.module.ts

```typescript
import { Module } from "@nestjs/common";
import { WebsocketService } from "./websocket.service";

@Module({
    providers: [WebsocketService],
    exports: [WebsocketService]
})
export class WebsocketModule {}
```

### B4. Import WebsocketModule vào AppModule

Trong ví dụ này, Socket.IO Server được khởi tạo độc lập tại Port 3001.

Không sử dụng @WebSocketGateway(), @WebSocketServer(), @SubscribeMessage() và các cơ chế xử lý Gateway của NestJS.

Có thể sử dụng trực tiếp thư viện ws theo phương pháp tương tự.

## 7.4. So sánh 3 cách

| Tiêu chí | Cách 1 | Cách 2 | Cách 3 |
|---|---|---|---|
| Thư viện giao tiếp | socket.io | ws | socket.io hoặc ws |
| NestJS Gateway | Có | Có | Không |
| NestJS Adapter | IoAdapter | WsAdapter | Không |
| Room | Có | Tự triển khai | Có nếu dùng Socket.IO |
| Guard, Pipe, Interceptor của Gateway | Có | Có | Không tự động |
| Quản lý kết nối | Thư viện + NestJS | Thư viện + NestJS | Tự tổ chức |
| Độ phức tạp triển khai | Thấp | Trung bình | Cao hơn |

Dự án lựa chọn cách 1: Socket.IO kết hợp NestJS Gateway.

## 7.5. Tài liệu tham khảo

- NestJS Gateway: https://docs.nestjs.com/websockets/gateways
- NestJS Adapter: https://docs.nestjs.com/websockets/adapter
- Socket.IO: https://socket.io/docs/v4/
- ws: https://github.com/websockets/ws