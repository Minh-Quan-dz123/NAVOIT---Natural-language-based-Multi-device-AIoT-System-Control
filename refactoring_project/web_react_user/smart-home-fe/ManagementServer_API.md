# Management Server – Tài liệu API

Nguồn: `src(7).zip` (Controller, Service, DTO) và `prisma(1).zip` (`schema.prisma`). Tổng cộng **49 HTTP API**, chia thành 10 nhóm. Tài liệu ưu tiên phục vụ lập trình FE.

## 1. Quy ước chung

- Base URL khi chạy local: `http://localhost:3000` (port có thể thay đổi qua `PORT`). Swagger: `/api`. Các HTTP endpoint **không có prefix `/api`**.
- Trừ đăng nhập và đăng ký, tất cả API HTTP yêu cầu header `Authorization: Bearer <access_token>`.
- Body gửi dạng JSON. `?` sau tên trường nghĩa là không bắt buộc; `| null` nghĩa là có thể nhận giá trị null; `[]` là mảng. `:id` là tham số đường dẫn kiểu số nguyên.
- Quyền: `JWT` = user hoặc admin đã xác thực, vẫn phải đáp ứng điều kiện sở hữu tài nguyên nếu Service yêu cầu; `Admin` = chỉ admin; `Public` = không cần JWT.
- HTTP thành công mặc định: POST 201 (riêng login 200), GET/PATCH/PUT/DELETE 200 (riêng DELETE devicetype 204, không body).
- Các tên kiểu dưới đây là quy ước tài liệu để mô tả chính xác cấu trúc JSON, không phải các DTO response đã tồn tại trong BE. Không có lớp bọc `data` chung.

## 2. Cấu trúc dữ liệu trả về

```typescript
interface UserBasic {
    id: number;
    username: string;
    phone: string | null;
    role: "user" | "admin";
}
interface User extends UserBasic {
    createAt: string;
}
interface LoginResponse {
    access_token: string;
    token_type: "Bearer";
}
interface MicrocontrollerType {
    id: number;
    typeName: string;
}
interface Microcontroller {
    id: number;
    macAddress: string;
    createAt: string;
    userId: number | null;
    microcontrollerTypeId: number;
}
interface MicrocontrollerDetail extends Microcontroller {
    microcontrollerType: MicrocontrollerType;
}
interface DeviceType {
    id: number;
    typeName: string;
    allowedStatuses: string[];
}
interface Device {
    id: number;
    gpio: number | null;
    description: string | null;
    deviceName: string | null;
    createAt: string;
    bindingStatus: "unbind" | "pending" | "binded";
    pendingCommandId: string | null;
    updateAt: string;
    userId: number;
    microcontrollerId: number | null;
    deviceTypeId: number;
}
interface Schedule {
    id: number;
    action: string;
    delay: number | null;
    duration: number | null;
    scheduledStartAt: number | null;
    scheduledEndAt: number | null;
    expiresAt: number | null;
    createAt: string;
    updatedAt: string;
    deviceId: number;
}
interface Tag {
    id: number;
    userId: number;
    value: string;
    createdAt: string;
    taggroupId: number;
}
interface TagGroup {
    id: number;
    createdAt: string;
    userId: number;
    tags: Tag[];
}
interface TagGroupDetail extends TagGroup {
    devices: Device[];
}
interface DeviceWithTags extends Device {
    tagGroups: TagGroup[];
}
interface CatalogDevice extends DeviceWithTags {
    deviceType: DeviceType;
    schedule: Schedule | null;
}
interface UserCatalog extends User {
    microcontrollers: MicrocontrollerDetail[];
    devices: CatalogDevice[];
    tagGroups: TagGroup[];
}
interface ScheduleDetail extends Schedule {
    device: Device & {
        deviceType: DeviceType;
        microcontroller: MicrocontrollerDetail | null;
    };
}
interface ScheduleWithDevice extends Schedule {
    device: Device & { deviceType: DeviceType };
}
interface MessageResponse {
    message: string;
}
interface CommandResponse extends MessageResponse {
    command_id: string;
}
interface CountResponse {
    count: number;
}
```

`DateTime` được serialize thành chuỗi ISO. Các trường thời gian BigInt của Schedule được BE chuyển thành `number | null` khi trả JSON qua API catalog và schedule. Thời điểm lịch dùng Unix timestamp tính bằng giây, delay/duration tính bằng giây. Các quan hệ chỉ xuất hiện nếu API có include/select tương ứng.

## 3. Danh sách HTTP API

### 3.1. Auth (2 API)

| Method | Endpoint | Quyền | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | Public | `{username: string, password: string, phone?: string}` | `UserBasic` |
| POST | `/auth/login` | Public | `{username: string, password: string}` | `LoginResponse` |

Ví dụ response login:

```json
{
    "access_token": "eyJ...",
    "token_type": "Bearer"
}
```

Password dài 8–64 ký tự. JWT chứa `sub` (user ID), `role`; thời hạn được cấu hình bằng `JWT_EXPIRES_IN`. Login không trả trực tiếp user, `expiresAt` hay `accessToken` dạng camelCase. Không có API logout, refresh-token hoặc `/user/me` trong source này.

### 3.2. User (6 API)

| Method | Endpoint | Quyền | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/user/catalog` | JWT, chính mình | — | `UserCatalog` |
| GET | `/user/:id` | JWT, chính mình hoặc admin | — | `User` |
| GET | `/user` | Admin | — | `User[]` |
| DELETE | `/user/:id` | JWT, chính mình hoặc admin | — | `User` đã xóa |
| PATCH | `/user/profile/:id` | JWT, chính mình hoặc admin | `{username?: string, phone?: string}` | `UserBasic` |
| PATCH | `/user/password` | JWT, chính mình | `{oldPassword: string, newPassword: string}` | `UserBasic` |

`GET /user/catalog` lấy toàn bộ user, MCU, thiết bị, lịch và tag của tài khoản trong JWT. Có thể dùng để khôi phục phiên đăng nhập và tải dữ liệu FE mà không cần biết trước user ID. Các response User không có password. Xóa user xóa thiết bị, lịch, tag và tag group, đồng thời đặt chủ sở hữu MCU về null.

### 3.3. MicrocontrollerType (5 API)

| Method | Endpoint | Quyền | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/microcontrollertype` | Admin | `{microcontrollerTypeName: string}` | `MicrocontrollerType` |
| GET | `/microcontrollertype` | JWT | — | `MicrocontrollerType[]` |
| GET | `/microcontrollertype/:id` | JWT | — | `MicrocontrollerType` |
| PATCH | `/microcontrollertype/:id` | Admin | `{newmicrocontrollerTypeName: string}` | `MicrocontrollerType` |
| DELETE | `/microcontrollertype/:id` | Admin | — | `MicrocontrollerType` đã xóa |

Tên loại được chuẩn hóa chữ thường; tên input dài 1–64 ký tự.

### 3.4. Microcontroller (8 API)

| Method | Endpoint | Quyền | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/microcontroller` | Admin | `{macAddress: string, microcontrollerType: string}` | `MicrocontrollerDetail` |
| GET | `/microcontroller` | JWT, MCU của mình | — | `MicrocontrollerDetail[]` |
| GET | `/microcontroller/admin` | Admin | — | `MicrocontrollerDetail[]` toàn hệ thống |
| GET | `/microcontroller/:id?microcontrollerTypeId=1` | JWT, sở hữu MCU | — | `MicrocontrollerDetail` |
| GET | `/microcontroller/:id/devices?microcontrollerTypeId=1` | JWT, sở hữu MCU | — | `Device[]` |
| PATCH | `/microcontroller/:id?microcontrollerTypeId=1` | Admin | `{macAddress: string, microcontrollerType: string}` | `MicrocontrollerDetail` |
| PATCH | `/microcontroller/:id/owner?microcontrollerTypeId=1` | Admin | `{newOwner: number}` | `Microcontroller` |
| DELETE | `/microcontroller/:id?microcontrollerTypeId=1` | Admin | — | `CountResponse` |

`microcontrollerTypeId` là query bắt buộc ở 5 route có ghi query; 1 chỉ là ví dụ. `microcontrollerType` trong body là tên loại (ví dụ `esp32`), không phải ID. Không được chuyển chủ khi MCU còn thiết bị liên kết. Xóa MCU giải phóng liên kết thiết bị; count = 0 nếu không tìm thấy MCU.

### 3.5. DeviceType (5 API)

| Method | Endpoint | Quyền | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/devicetype` | Admin | `{typeName: string, allowedStatuses: string[]}` | `DeviceType` |
| GET | `/devicetype` | JWT | — | `DeviceType[]` |
| GET | `/devicetype/:id` | JWT | — | `DeviceType` |
| PATCH | `/devicetype/:id` | Admin | `{typeName?: string, allowedStatuses?: string[]}` | `DeviceType` |
| DELETE | `/devicetype/:id` | Admin | — | HTTP 204, không body |

Service chuẩn hóa `typeName` thành chữ thường, `allowedStatuses` thành chữ hoa.

### 3.6. Device (6 API)

| Method | Endpoint | Quyền | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/device` | JWT | `{deviceName: string, deviceTypeId: number}` | `Device` |
| GET | `/device` | JWT | — | `Device[]` của mình |
| GET | `/device/:id` | JWT | — | `Device` của mình |
| PATCH | `/device/:id` | JWT | `{deviceName?: string, deviceTypeId?: number}` | `Device` |
| DELETE | `/device/:id` | JWT | — | `Device` đã xóa |
| PATCH | `/device/:id/unbind` | JWT | — | `Device` sau cập nhật |

Tên thiết bị bắt buộc khi tạo, tối đa 150 ký tự, chuẩn hóa chữ thường. Tạo thiết bị chỉ tạo bản ghi DB, chưa gán GPIO/MCU. Xóa thiết bị cũng xóa lịch trên DB. PATCH unbind chỉ giải phóng trạng thái `pending` sau ít nhất 13 giây không cập nhật; không dùng để tháo liên kết thông thường (xem mục 3.10).

### 3.7. Tag (6 API)

Tất cả yêu cầu JWT và kiểm tra quyền sở hữu.

| Method | Endpoint | Body | Response |
| --- | --- | --- | --- |
| POST | `/tag/description` | `{description: string, deviceId: number}` | `DeviceWithTags` |
| PUT | `/tag/description` | `{description: string, deviceId: number}` | `DeviceWithTags` |
| POST | `/tag` | `{tagValue: string, groupTagId?: number, deviceId: number}` | `TagGroupDetail` |
| DELETE | `/tag/:id` | — | `MessageResponse` |
| GET | `/tag/taggroup/device/:id` | — | `TagGroup[]` của device |
| GET | `/tag/taggroup` | — | `TagGroup[]` của user |

POST description tạo mô tả, PUT cập nhật mô tả và các tag liên quan qua NLP. POST tag có thể gắn nhóm tag hiện hữu hoặc tạo nhóm mới. DELETE tag xóa cả nhóm nếu nhóm không còn tag.

### 3.8. Schedule (4 API)

Tất cả yêu cầu JWT, dữ liệu thuộc tài khoản hiện tại; không có body.

| Method | Endpoint | Response |
| --- | --- | --- |
| GET | `/schedule` | `ScheduleDetail[]` |
| GET | `/schedule/:id` | `ScheduleDetail` |
| GET | `/schedule/device/:id` | `Schedule \| null` |
| GET | `/schedule/microcontroller/:id` | `ScheduleWithDevice[]` |

GET theo device trả null nếu device tồn tại nhưng chưa có lịch. Hủy lịch qua API mục 3.10 hoặc NLP.

### 3.9. NLP / Natural command (1 API)

| Method | Endpoint | Quyền | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/nlp` | JWT | `{naturalCommand: string}` | `MessageResponse` |

Ví dụ request:

```json
{"naturalCommand": "Bật đèn phòng khách sau 10 phút"}
```

Response có thể là một trong các message (viết lại dấu tiếng Việt cho dễ đọc):

- `Đã phân tích câu lệnh thành công và gửi đi` (TURN_ON/TURN_OFF).
- `Đã gửi yêu cầu điều khiển tới các thiết bị` (CANCEL_SCHEDULE).
- `Đã nhận được lệnh nhưng không phát hiện có yêu cầu gì` (nhánh còn lại, QUERY_STATUS chưa triển khai).

Không trả trực tiếp intent, tags, schedule hoặc danh sách device. Kết quả xử lý từ MCU đến sau qua Socket.IO.

### 3.10. Đồng bộ và điều khiển thiết bị (6 API)

Tất cả yêu cầu JWT và quyền sở hữu MCU/device.

| Method | Endpoint | Body | Response |
| --- | --- | --- | --- |
| POST | `/microcontroller/:id/bind/device` | `{deviceId: number, gpio: number}` | `CommandResponse` (`CMD_001`) |
| DELETE | `/microcontroller/:id/bind/device` | `{deviceId: number, gpio: number}` | `MessageResponse` |
| POST | `/sync/microcontroller/:id/device` | — | `CommandResponse` (`CMD_03`) |
| POST | `/device/:id/control` | `{action: string}` | `CommandResponse` (`CMD_005`) |
| DELETE | `/schedule/device/:id` | — | `CommandResponse` (`CMD_005`) hoặc `CountResponse` |
| POST | `/sync/microcontroller/:id/schedule` | — | `CommandResponse` (`CMD_006`) |

- Bind: chuyển device sang pending, gửi yêu cầu MQTT, đợi MCU xác nhận.
- DELETE bind: xóa liên kết và lịch ở DB trước; message cho biết đã gửi yêu cầu tới MCU, chưa đồng bộ được hoặc vốn chưa liên kết. DTO hiện vẫn bắt buộc gpio dù Service dùng gpio trong DB.
- Control: điều khiển tức thời, device phải binded và không có lịch. Có lỗi kiểm tra hoa/thường của action (xem mục 6).
- DELETE schedule: nếu chưa liên kết thì xóa lịch tại DB và trả `{count: number}`; nếu đã liên kết thì gửi yêu cầu cancel_schedule và xóa lịch DB, trả message cùng command_id.

HTTP trả về xác nhận xử lý/gửi yêu cầu, **không đồng nghĩa MCU đã thực hiện thành công**.

## 4. Socket.IO – thông báo từ BE tới FE

Gateway dùng Socket.IO (không phải WebSocket thuần). FE kết nối tới cùng server HTTP, truyền JWT qua `auth.token` (không thêm chữ Bearer vào token). Ví dụ:

```typescript
import { io } from "socket.io-client";
const socket = io("http://localhost:3000", { auth: { token: accessToken } });
```

Gateway xác thực JWT, đưa client vào room `user_<userId>`, gửi event `ready`. Nếu token không hợp lệ thì ngắt kết nối. Không có handler nghiệp vụ nhận event từ FE trong Gateway hiện tại.

| Event | Payload |
| --- | --- |
| `ready` | `{userId: number}` |
| `CREATE_DEVICE_RESPONSE` | `{deviceId: number, deviceName: string \| null, microcontrollerId: number, gpio: number, bindingStatus: "binded" \| "unbind", status: "success" \| "error", message: string}` |
| `DELETE_DEVICE_RESPONSE` | `{microcontrollerId: number, gpio: number, status: "success" \| "error", message: string}` |
| `REFRESH_DEVICE_RESPONSE` | `{microcontrollerId: number, status: "success", message: string}` |
| `DEVICE_CONTROL_RESPONSE` | `{microcontrollerId: number, gpio: number, status: string, message: string}` |
| `REFRESH_SCHEDULE_RESPONSE` | `{microcontrollerId: number, status: "success", message: string}` |
| `REFRESH_TIME_ACK` | `{microcontrollerId: number, status: string, message: string}` |
| `RESTORE_STATE_REQUEST` | `{microcontrollerId: number, message: string}` |

Các event REFRESH chỉ xác nhận đã kiểm tra và gửi yêu cầu đồng bộ, không đảm bảo mọi yêu cầu tiếp theo đã hoàn tất. FE có thể tải lại catalog/device/schedule sau khi nhận event phù hợp. Không có `command_id` trong các payload Socket.IO trên; chưa thể dùng nó để ghép chính xác HTTP request với event.

## 5. Internal API – Management Server gọi NLP Server

Không gọi trực tiếp từ FE. Các đường dẫn dưới đây là đường dẫn tương đối mà `NlpClientService` dùng với `NLP_SERVER_URL`; cần xem cấu hình thực tế để biết base URL có bao gồm `/internal` hay không.

| Method | Endpoint | Body | Response dự kiến theo interface |
| --- | --- | --- | --- |
| POST | `/extract-tags` | `{text: string}` | `{tags: string[]}` |
| POST | `/parse-command` | `{text: string}` | `{intent: string, tags: string[] \| null, schedule: {delay: string \| null, duration: string \| null, scheduleStartAt: string \| null, scheduleEndAt: string \| null}}` |

Header `Internal-Key`; timeout lấy từ `NLP_SERVER_TIMEOUT`. Đây là hợp đồng phía client NestJS, chưa kiểm chứng server NLP trong hai ZIP.

## 6. Lưu ý khi tích hợp FE

- AuthProvider: lưu `response.access_token` vào sessionStorage; xác thực/khôi phục dữ liệu bằng `GET /user/catalog` (hoặc giải mã `sub` rồi gọi `GET /user/:id`). Giải mã JWT ở FE không thay thế việc BE xác thực. Logout thực hiện phía FE; không có route logout.
- Mã lỗi thường gặp: 400 (dữ liệu sai), 401 (JWT/thông tin xác thực sai), 403 (không có quyền), 404 (không tìm thấy), 409 (xung đột), 500 (lỗi hệ thống). NestJS thường trả `{statusCode, message, error}`; `message` có thể là chuỗi hoặc mảng chuỗi khi validation lỗi.
- `main.ts` chưa gọi `enableCors()`; Gateway cũng chưa cấu hình CORS. Khi chạy FE khác origin cần cấu hình CORS hoặc reverse proxy phù hợp.
- Lỗi tiềm ẩn: DeviceTypeService lưu allowedStatuses chữ hoa, nhưng manualDeviceControl kiểm tra `dto.action.trim().toLowerCase()`. Có thể bị từ chối dù action hợp lệ; cần thống nhất chuẩn hóa ở BE.
- `command_id` hiện có giá trị cố định theo loại lệnh, không phải ID duy nhất cho mỗi request; các event Socket.IO không trả trường này. Không dùng nó làm khóa duy nhất của tin nhắn Chatbot.
- Tài liệu tổng hợp bằng đọc mã nguồn tĩnh, chưa chạy server, DB, MQTT hoặc thử API thực tế. Không mô tả chi tiết giao thức MQTT nội bộ vì trọng tâm là API tích hợp FE.
