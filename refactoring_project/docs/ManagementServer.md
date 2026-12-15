# Management Server

## 1. Tổng quan

Management Server là Server trung tâm của hệ thống điều khiển nhà thông minh bằng ngôn ngữ tự nhiên. Sau khi refactoring, Server này đảm nhiệm việc quản lý dữ liệu của Device Registry Server cũ và tiếp nhận thêm các nghiệp vụ điều phối thiết bị, xử lý lịch, giao tiếp MQTT trước đây thuộc NLP Server.

NLP Server vẫn tồn tại riêng, nhưng nhiệm vụ chính của nó là phân tích ngôn ngữ tự nhiên. Management Server sử dụng kết quả phân tích đó để tìm thiết bị, chuẩn hóa thời gian và tạo lệnh điều khiển.

Các nhiệm vụ chính của Management Server:

- Xác thực và phân quyền người dùng.
- Quản lý tài khoản, loại vi điều khiển, vi điều khiển, loại thiết bị và thiết bị.
- Quản lý mô tả thiết bị, các tag và nhóm từ đồng nghĩa (TagGroup).
- Tiếp nhận câu lệnh tự nhiên, tìm thiết bị phù hợp và xử lý lịch điều khiển.
- Gửi lệnh đến vi điều khiển, tiếp nhận phản hồi và xử lý đồng bộ dữ liệu.
- Chủ động thông báo kết quả cho Frontend qua WebSocket.

Server giao tiếp với Frontend và NLP Server qua HTTP, với vi điều khiển qua MQTT Broker, và lưu dữ liệu trong PostgreSQL thông qua Prisma. Việc thực thi lệnh và chạy lịch thực tế vẫn thuộc về vi điều khiển.

## 2. Tổ chức mã nguồn

Project sử dụng NestJS, TypeScript và Node.js. Mã nguồn được chia thành các module theo nghiệp vụ, thay vì tập trung tất cả API vào một Controller hoặc Service.

```text
src/
├── publicApi/
│   ├── 1_auth/
│   ├── 2_user/
│   ├── 3_microControllerType/
│   ├── 4_microController/
│   ├── 5_deviceType/
│   ├── 6_device/
│   ├── 7_tag/
│   ├── 8_schedule/
│   ├── 9_nlp/
│   └── 10_ sync_http/
├── internalApi/
├── mqtt-websocketApi/
│   ├── publisherManager/
│   ├── subcriberManager/
│   └── websocketGateway/
├── guards/
│   ├── jwtGuard/
│   └── roleGuard/
├── prisma/
├── utils/
│   └── normalizeSchedule/
├── app.module.ts
└── main.ts
prisma/
└── schema.prisma
```

| Thành phần | Nhiệm vụ |
| --- | --- |
| `publicApi` | Chứa 10 module HTTP phục vụ Frontend, tổng cộng 48 endpoint. |
| `internalApi` | Đóng gói việc gọi HTTP sang NLP Server; không phải nhóm endpoint HTTP nhận yêu cầu từ bên ngoài. |
| `publisherManager` | Quản lý kết nối MQTT dùng để gửi message. |
| `subcriberManager` | Tiếp nhận message MQTT, phân loại command và xử lý nghiệp vụ phản hồi. |
| `websocketGateway` | Quản lý kết nối WebSocket và gửi thông báo cho từng người dùng. |
| `guards` | Xác thực JWT và kiểm tra quyền truy cập API. |
| `prisma` | Cung cấp Prisma Client cho các Service truy cập database. |
| `utils` | Chứa các hàm hỗ trợ, nổi bật là chuẩn hóa cụm thời gian tự nhiên. |
| `app.module.ts` | Đăng ký module và cấu hình môi trường. |
| `main.ts` | Khởi tạo HTTP Server, Swagger, validation và MQTT Subscriber. |

Trong mỗi module HTTP, Controller tiếp nhận request, DTO quy định và kiểm tra dữ liệu đầu vào, Service xử lý nghiệp vụ, còn Module khai báo các thành phần và phụ thuộc cần sử dụng. Các Service có thể dùng chung PrismaService, NlpClientService hoặc MqttPublisherService mà không cần tự tạo lại kết nối.

Swagger được mở tại `/api` để xem và thử REST API. Các đường dẫn dưới đây là route thực tế của Controller, không có tiền tố `/api` chung.

## 3. Tổ chức dữ liệu

Database có 8 model chính:

| Model | Nội dung quản lý |
| --- | --- |
| User | Tài khoản, mật khẩu đã băm, số điện thoại và quyền `user` hoặc `admin`. |
| MicrocontrollerType | Danh sách loại vi điều khiển. |
| Microcontroller | Địa chỉ MAC, loại vi điều khiển và người sở hữu (có thể chưa có chủ). |
| DeviceType | Loại thiết bị và danh sách hành động được hỗ trợ (`allowedStatuses`). |
| Device | Tên, mô tả, chủ sở hữu, loại thiết bị, liên kết MCU/GPIO và trạng thái liên kết. |
| Schedule | Hành động, độ trễ, thời lượng, mốc bắt đầu/kết thúc và thời điểm hết hạn. |
| TagGroup | Nhóm tag có cùng ý nghĩa, thuộc một người dùng. |
| Tag | Giá trị tag và nhóm mà tag thuộc về. |

Một User có nhiều MCU, Device và TagGroup. Một MCU có nhiều Device. Device có thể được tạo trước khi gắn GPIO. Mỗi Device có tối đa một Schedule. Device và TagGroup có quan hệ nhiều-nhiều, còn một TagGroup có nhiều Tag.

Các ràng buộc quan trọng:

- Không trùng MAC trong cùng loại MCU; không trùng cặp MCU và GPIO giữa các Device.
- Mỗi giá trị tag chỉ tồn tại một lần trong phạm vi một User.
- Mỗi Device chỉ có một bản ghi lịch; `pendingCommandId` cũng có ràng buộc duy nhất.
- `bindingStatus` có ba giá trị: `unbind` (chưa gắn), `pending` (chờ xác nhận), `binded` (đã gắn).

Phiên bản này không lưu trạng thái bật/tắt hiện tại của thiết bị trong model Device, cũng không có trạng thái online/offline trong model Microcontroller. Trạng thái liên kết không đồng nghĩa với trạng thái bật/tắt.

Các mốc thời gian lịch được lưu theo Unix timestamp tính bằng giây; những trường BigInt được chuyển thành number trong API đọc lịch và catalog để trả JSON.

## 4. Các nhóm API và nghiệp vụ

Ngoại trừ đăng ký và đăng nhập, các REST API đều yêu cầu JWT. Admin có thêm quyền quản trị danh mục và tài khoản; các API thao tác thiết bị của người dùng vẫn kiểm tra quyền sở hữu theo ID trong JWT.

### 4.1. Auth – Xác thực

| API | Luồng xử lý |
| --- | --- |
| `POST /auth/register` | Kiểm tra username và số điện thoại (nếu có) đã tồn tại chưa, băm mật khẩu bằng bcrypt, tạo tài khoản với quyền mặc định `user`, trả thông tin tài khoản không kèm mật khẩu. |
| `POST /auth/login` | Tìm tài khoản, so sánh mật khẩu, nếu đúng thì tạo JWT chứa user ID và role, trả access token dạng Bearer. |

JWT được thiết kế dùng cặp khóa private/public với RS256. JwtAuthGuard xác minh token, thời hạn, issuer và kiểm tra lại tài khoản cùng role trong database. RoleGuard đối chiếu quyền người dùng với quyền được khai báo trên Controller/API.

### 4.2. User – Quản lý tài khoản

| API | Luồng xử lý |
| --- | --- |
| `GET /user/catalog` | Lấy thông tin tài khoản hiện tại cùng toàn bộ MCU, Device, loại thiết bị, lịch và nhóm tag. Không lấy mật khẩu. FE có thể dùng API này để tải tổng quan dữ liệu quản lý. |
| `GET /user/:id` | Xem thông tin tài khoản; user chỉ xem mình, admin có thể xem người khác. |
| `GET /user` | Admin lấy danh sách tài khoản. |
| `PATCH /user/profile/:id` | Cập nhật username, số điện thoại; user chỉ sửa mình, admin có thể sửa người khác. |
| `PATCH /user/password` | Kiểm tra mật khẩu cũ của tài khoản đang đăng nhập, băm và lưu mật khẩu mới. |
| `DELETE /user/:id` | User xóa tài khoản của mình hoặc admin xóa tài khoản khác. Trong transaction, xóa lịch, thiết bị, tag, nhóm tag và bỏ quyền sở hữu MCU trước khi xóa User. |

Việc xóa tài khoản chỉ xử lý dữ liệu trên Server, không gửi MQTT để xóa cấu hình vật lý trên MCU.

### 4.3. MicrocontrollerType – Quản lý loại vi điều khiển

| API | Luồng xử lý |
| --- | --- |
| `POST /microcontrollertype` | Admin tạo loại MCU mới, kiểm tra trùng tên. |
| `GET /microcontrollertype` | Lấy danh sách loại MCU. |
| `GET /microcontrollertype/:id` | Lấy chi tiết một loại MCU. |
| `PATCH /microcontrollertype/:id` | Admin cập nhật tên loại, kiểm tra xung đột tên. |
| `DELETE /microcontrollertype/:id` | Admin xóa loại MCU; ràng buộc database ngăn xóa khi vẫn có MCU tham chiếu. |

Tên loại MCU còn được dùng để xây dựng MQTT topic và xác định nguồn gửi message.

### 4.4. Microcontroller – Quản lý vi điều khiển

Các route chi tiết, danh sách thiết bị, sửa, chuyển chủ và xóa MCU bên dưới yêu cầu query `microcontrollerTypeId`.

| API | Luồng xử lý |
| --- | --- |
| `POST /microcontroller` | Admin kiểm tra loại MCU, chuẩn hóa MAC, kiểm tra trùng loại và MAC rồi tạo MCU. |
| `GET /microcontroller` | Lấy các MCU thuộc tài khoản đang đăng nhập. |
| `GET /microcontroller/admin` | Admin lấy toàn bộ MCU. |
| `GET /microcontroller/:id` | Lấy thông tin MCU theo ID, loại MCU và chủ sở hữu. |
| `GET /microcontroller/:id/devices` | Kiểm tra quyền sở hữu MCU rồi trả các Device đã liên kết. |
| `PATCH /microcontroller/:id` | Admin cập nhật thông tin nhận diện (loại và MAC), kiểm tra loại hợp lệ và trùng định danh. |
| `PATCH /microcontroller/:id/owner` | Admin kiểm tra MCU và chủ mới tồn tại; chỉ chuyển quyền khi không còn Device liên kết với MCU. |
| `DELETE /microcontroller/:id` | Admin bỏ toàn bộ liên kết GPIO của Device thuộc MCU, đưa về `unbind`, xóa MCU trong transaction. Không xóa các Device logic. |

Xóa MCU không trực tiếp gửi MQTT và không xóa các lịch gắn với Device vừa được tháo liên kết. Người dùng có thể xử lý lịch còn lại riêng.

### 4.5. DeviceType – Quản lý loại thiết bị

| API | Luồng xử lý |
| --- | --- |
| `POST /devicetype` | Admin tạo loại thiết bị và danh sách hành động được phép. |
| `GET /devicetype` | Lấy tất cả loại thiết bị. |
| `GET /devicetype/:id` | Xem chi tiết loại thiết bị. |
| `PATCH /devicetype/:id` | Admin cập nhật tên hoặc danh sách hành động. |
| `DELETE /devicetype/:id` | Admin xóa loại; từ chối nếu đang có thiết bị sử dụng loại đó. |

`allowedStatuses` được thuật toán tìm Device kiểm tra trực tiếp với intent của câu lệnh. Vì vậy, nếu loại đèn hỗ trợ bật, tắt, hủy lịch thì nên cấu hình các giá trị `TURN_ON`, `TURN_OFF`, `CANCEL_SCHEDULE` tương ứng. Đây là danh sách hành động hỗ trợ, không phải trạng thái hiện tại của Device.

### 4.6. Device – Quản lý thiết bị logic

| API | Luồng xử lý |
| --- | --- |
| `POST /device` | Kiểm tra tên, loại thiết bị rồi tạo Device thuộc người dùng. Chưa gắn MCU/GPIO, chưa tạo mô tả hay lịch. |
| `GET /device` | Lấy toàn bộ Device của người dùng. |
| `GET /device/:id` | Lấy chi tiết Device thuộc người dùng. |
| `PATCH /device/:id` | Kiểm tra quyền sở hữu, cập nhật tên và/hoặc loại thiết bị. |
| `DELETE /device/:id` | Xóa lịch và Device trong transaction trên database. Không trực tiếp gửi MQTT. |
| `PATCH /device/:id/unbind` | Giải phóng một yêu cầu gắn GPIO bị treo ở `pending` sau ít nhất 13 giây tính từ lần cập nhật Device; kiểm tra trạng thái lần nữa khi cập nhật. |

Việc tạo Device logic và việc gắn Device với GPIO là hai nghiệp vụ riêng. Nhờ đó, một thiết bị có thể được khai báo và quản lý dù chưa lắp vào MCU. Mô tả và tag được xử lý ở module Tag; liên kết vật lý được xử lý ở module Sync.

### 4.7. Tag – Quản lý mô tả và tag

Ví dụ, các tag “đèn”, “bóng điện” có thể nằm trong cùng một TagGroup. Một thiết bị có thể thuộc thêm các nhóm “phòng khách”, “tầng 1”. Việc tổ chức theo nhóm giúp nhiều thiết bị dùng chung tag và hỗ trợ cách gọi đồng nghĩa.

| API | Luồng xử lý |
| --- | --- |
| `POST /tag/description` | Kiểm tra quyền sở hữu, chỉ cho tạo khi Device chưa có mô tả. Gọi NLP Server trích tag rồi tạo hoặc tái sử dụng TagGroup, gắn với Device và lưu mô tả. |
| `PUT /tag/description` | Trích tag từ mô tả mới; yêu cầu Device đã có mô tả. Tháo toàn bộ liên kết nhóm cũ, xóa nhóm và tag không còn dùng chung, sau đó tạo lại liên kết theo mô tả mới. |
| `POST /tag` | Thêm tag thủ công cho một Device hoặc thêm từ đồng nghĩa vào một TagGroup đã có. |
| `DELETE /tag/:id` | Xóa tag thuộc người dùng; nếu nhóm không còn tag thì xóa luôn nhóm. |
| `GET /tag/taggroup/device/:id` | Lấy các nhóm tag và tag của một Device sau khi kiểm tra quyền sở hữu. |
| `GET /tag/taggroup` | Lấy toàn bộ nhóm tag và tag của người dùng. |

Khi thêm tag thủ công, Server xử lý ba trường hợp:

1. Tag đã tồn tại: dùng lại nhóm của tag đó và liên kết nhóm với Device. Nếu chỉ định một nhóm khác với nhóm hiện tại của tag thì báo xung đột.
2. Tag mới và có ID nhóm: thêm tag vào nhóm hiện có, rồi liên kết nhóm với Device.
3. Tag mới và chưa có ID nhóm: tạo TagGroup mới, tạo Tag rồi liên kết với Device.

Thay đổi mô tả có thể làm mất các liên kết tag được thêm thủ công trước đó, vì Server xây dựng lại toàn bộ nhóm tag của Device. Xóa một tag dùng chung cũng ảnh hưởng đến tất cả Device sử dụng nhóm đó. Các thao tác nhiều bước với database được đặt trong transaction.

### 4.8. Schedule – Quản lý lịch

Module Schedule chỉ phụ trách đọc dữ liệu lịch. Tạo/cập nhật lịch nằm ở `POST /nlp`; hủy và đồng bộ lịch nằm ở module Sync HTTP.

| API | Luồng xử lý |
| --- | --- |
| `GET /schedule` | Lấy tất cả lịch đã lưu của người dùng, kèm thông tin Device và MCU. |
| `GET /schedule/:id` | Lấy một lịch thuộc người dùng. |
| `GET /schedule/device/:id` | Kiểm tra Device thuộc người dùng, trả lịch hoặc `null` nếu chưa có. |
| `GET /schedule/microcontroller/:id` | Kiểm tra quyền sở hữu MCU, trả các lịch của Device thuộc MCU đó. |

Không có API riêng để tạo lịch thủ công từ dữ liệu thời gian có cấu trúc trong phiên bản source này. Các API đọc trả lịch đã lưu, không tự lọc lịch hết hạn theo `expiresAt`.

### 4.9. NLP – Điều khiển thiết bị bằng ngôn ngữ tự nhiên

API: `POST /nlp`. Frontend gửi câu lệnh trong trường `naturalCommand`. Management Server thực hiện các bước sau:

**Bước 1 – Phân tích câu lệnh.** Gọi `POST /parse-command` trên NLP Server, nhận intent, các tag và thông tin thời gian dưới dạng cụm từ tự nhiên. Management Server không trực tiếp chạy mô hình PhoBERT.

**Bước 2 – Phân loại intent.**

- `TURN_ON`, `TURN_OFF`: tìm thiết bị, xử lý lịch nếu có, gửi lệnh.
- `CANCEL_SCHEDULE`: tìm thiết bị và gửi yêu cầu hủy lịch.
- `QUERY_STATUS`: chưa triển khai xử lý riêng.
- `NO_ACTION`, `UNKNOWN` và intent không được hỗ trợ: không gửi lệnh, trả thông báo không phát hiện yêu cầu xử lý (với đầu vào hợp lệ).

**Bước 3 – Tìm thiết bị.** Chỉ xét Device của người dùng đã có MCU và GPIO, loại thiết bị hỗ trợ intent, và có ít nhất một TagGroup chứa tag khớp chính xác với đầu vào. Sau đó đếm số TagGroup khớp của từng Device và chọn tất cả Device đạt số điểm cao nhất.

Ví dụ câu “bật đèn phòng khách”, NLP Server trả tag `đèn`, `phòng khách`:

| Thiết bị | Số nhóm khớp |
| --- | ---: |
| Đèn số 1 phòng khách | 2 |
| Đèn số 2 phòng khách | 2 |
| Đèn phòng ngủ | 1 |

Server chọn cả đèn số 1 và số 2. Nếu hai từ đồng nghĩa cùng khớp một nhóm, nhóm đó chỉ được tính một lần. Cách này hỗ trợ điều khiển nhiều thiết bị mà không cần xây dựng thuật toán tìm kiếm phức tạp.

**Bước 4 – Chuẩn hóa thời gian.** Nếu có lịch, chuyển `delay` và `duration` thành số giây; chuyển thời điểm bắt đầu/kết thúc thành Unix timestamp của ngày hiện tại theo múi giờ local của Server. Ví dụ “sau 10 phút” thành 600 giây, “trong 30 phút” thành 1800 giây. Hàm chuẩn hóa sử dụng biểu thức chính quy để nhận các đơn vị giờ, tiếng, phút, giây và cách nói giờ rưỡi.

**Bước 5 – Gửi lệnh và lưu lịch.** Với mỗi Device được chọn, tạo một `DEVICE_CONTROL_REQUEST` và publish đến topic của MCU tương ứng. Sau khi publish thành công:

- Có lịch: tạo mới hoặc cập nhật lịch hiện tại của Device, tính `expiresAt` từ các tham số thời gian.
- Không có lịch (bật/tắt ngay): xóa lịch cũ nếu có.
- Hủy lịch: gửi action `cancel_schedule` và xóa lịch đã lưu.

**Bước 6 – Trả kết quả.** HTTP response thông báo đã phân tích và gửi lệnh; không chờ MCU xử lý xong. Khi MCU gửi `DEVICE_CONTROL_RESPONSE`, Subscriber chuyển kết quả qua WebSocket. Phản hồi này không cập nhật lại lịch trong database và không lưu trạng thái ON/OFF.

### 4.10. Sync HTTP – Quản lý liên kết và đồng bộ

| API | Nhiệm vụ |
| --- | --- |
| `POST /microcontroller/:id/bind/device` | Gắn Device vào một GPIO trên MCU. |
| `DELETE /microcontroller/:id/bind/device` | Tháo liên kết Device khỏi MCU. |
| `POST /sync/microcontroller/:id/device` | Yêu cầu đồng bộ danh sách GPIO của MCU. |
| `DELETE /schedule/device/:id` | Hủy lịch của Device bằng thao tác thủ công. |
| `POST /sync/microcontroller/:id/schedule` | Yêu cầu đồng bộ lịch của MCU. |

**Gắn thiết bị (ưu tiên xác nhận của MCU):**

1. Kiểm tra Device và MCU thuộc người dùng; Device chưa liên kết, chưa pending; GPIO chưa được sử dụng hay giữ chỗ.
2. Lưu trạng thái `pending` và `pendingCommandId` theo cặp `[mcuId-gpio]`. Chưa ghi MCU/GPIO chính thức vào Device.
3. Publish `CREATE_DEVICE_REQUEST` rồi trả HTTP response.
4. Khi nhận `CREATE_DEVICE_RESPONSE`, Subscriber tìm Device đang pending theo MCU/GPIO. Thành công thì lưu liên kết và chuyển sang `binded`; lỗi thì đưa về `unbind`. Sau đó thông báo FE qua WebSocket.
5. Nếu không nhận được phản hồi, có thể gọi `PATCH /device/:id/unbind` sau thời gian chờ 13 giây để giải phóng pending.

**Tháo liên kết (ưu tiên Server):** Server kiểm tra quyền và liên kết hiện tại, xóa MCU/GPIO cùng lịch trên database trong transaction, sau đó publish `DELETE_DEVICE_REQUEST`. Nếu MQTT lỗi, liên kết trên Server vẫn đã được tháo. Phản hồi từ MCU chỉ dùng để thông báo. Cách này tránh việc MCU hỏng làm thiết bị bị giữ liên kết vĩnh viễn.

**Đồng bộ thiết bị:** Server kiểm tra quyền sở hữu MCU và gửi `REFRESH_DEVICE_REQUEST`. Subscriber nhận danh sách GPIO, so sánh với database: GPIO thừa trên MCU thì gửi lệnh xóa, GPIO thiếu thì gửi lệnh tạo. Các GPIO đã trùng được giữ nguyên. Server không kiểm tra sâu tên hoặc loại thiết bị của GPIO đã trùng và không tự phục hồi lịch trong luồng này.

**Hủy lịch thủ công:** Nếu Device chưa có đầy đủ liên kết MCU/GPIO, Server dọn liên kết không đầy đủ và xóa lịch trực tiếp. Nếu đã liên kết, publish `DEVICE_CONTROL_REQUEST` với action `cancel_schedule`, sau đó xóa lịch trên database mà không đợi MCU xác nhận.

**Đồng bộ lịch:** Server gửi `REFRESH_SCHEDULE_REQUEST`. Khi MCU trả snapshot hợp lệ và `time_valid = true`, Server chỉ giữ các lịch cùng tồn tại trên database và đang active trên MCU, đối chiếu theo GPIO. Lịch chỉ có trên Server bị xóa khỏi database; lịch active chỉ có trên MCU được gửi lệnh hủy. Lịch đã inactive trên MCU không được giữ lại trên Server. Cách xử lý này tránh tự chạy lại một lịch đã lỡ thời điểm thực thi.

## 5. Tích hợp các thành phần

### 5.1. HTTP và NLP Client

NlpClientService sử dụng Axios để gọi hai API của NLP Server:

| API đích | Sử dụng khi |
| --- | --- |
| `POST /extract-tags` | Tạo hoặc cập nhật mô tả Device để trích xuất danh sách tag. |
| `POST /parse-command` | Phân tích câu lệnh tự nhiên thành intent, tag và các cụm thời gian. |

Cả hai gửi văn bản trong trường `text`. URL, timeout và `Internal-Key` được lấy từ cấu hình môi trường. Management Server chịu trách nhiệm nghiệp vụ sau khi nhận kết quả NLP; NLP Client chỉ đóng gói giao tiếp HTTP.

### 5.2. Prisma và PostgreSQL

Prisma là lớp truy cập cơ sở dữ liệu (ORM). Thay vì viết trực tiếp SQL trong các Service, Server sử dụng Prisma Client được sinh từ `schema.prisma` để tạo, đọc, sửa, xóa và truy vấn dữ liệu theo quan hệ.

Ví dụ khi tải catalog, Prisma lấy User kèm MCU, Device, lịch và nhóm tag. Khi tìm thiết bị theo câu lệnh, Prisma lọc theo quyền sở hữu, hành động hỗ trợ và đếm nhóm tag phù hợp.

Các transaction được sử dụng cho những thao tác nhiều bước cần thống nhất dữ liệu, như xóa User, thay mô tả và tag, xóa Device cùng lịch, hoặc tháo liên kết. Transaction chỉ đảm bảo tính nhất quán trong database, không bao gồm MQTT và các thao tác vật lý trên MCU.

### 5.3. MQTT

MQTT giúp Server và MCU trao đổi message theo mô hình publish/subscribe thông qua Broker. Management Server có hai kết nối riêng:

- Publisher sử dụng thư viện `mqtt`, gửi JSON với QoS mặc định là 1. Nếu chưa kết nối Broker thì báo lỗi dịch vụ không khả dụng.
- Subscriber sử dụng MQTT transport của NestJS Microservices để nhận message theo các topic đã đăng ký và chuyển tới Service tương ứng.

Cả hai sử dụng cấu hình Broker từ biến môi trường, clean session, reconnect sau 2 giây và connect timeout 10 giây. Publisher có client ID riêng với hậu tố `-publisher`.

Cấu trúc topic:

```text
iot/{mcuType}/v1/{mac}/{direction}/{messageType}
```

Ví dụ Server gửi lệnh tới ESP32: `iot/esp32/v1/D8BFC0800FA0/FROM_SV/command`. ESP32 phản hồi trên hướng `FROM_ESP32`. Hai loại message là `command` và `configuration`.

Subscriber đăng ký `iot/+/v1/+/+/command` và `iot/+/v1/+/+/configuration`, kiểm tra loại MCU, MAC, hướng gửi, dữ liệu payload và đối chiếu MAC trong topic với payload trước khi xử lý.

| Message nhận từ MCU | Server xử lý |
| --- | --- |
| `CREATE_DEVICE_RESPONSE` | Chốt hoặc hủy liên kết đang pending; thông báo FE. |
| `DELETE_DEVICE_RESPONSE` | Thông báo kết quả tháo liên kết. |
| `DEVICE_CONTROL_RESPONSE` | Thông báo kết quả xử lý lệnh bật/tắt/hủy lịch. |
| `REFRESH_DEVICE_RESPONSE` | Đối chiếu GPIO và gửi lệnh tạo/xóa phần chênh lệch. |
| `REFRESH_SCHEDULE_RESPONSE` | Đối chiếu lịch active theo GPIO và loại bỏ phần chênh lệch. |
| `REFRESH_TIME_REQUEST` | Gửi `REFRESH_TIME_RESPONSE` chứa Unix timestamp hiện tại. |
| `REFRESH_TIME_ACK` | Thông báo kết quả đồng bộ thời gian. |
| `RESTORE_STATE_REQUEST` | Khôi phục các liên kết Device và xử lý lịch sau khi MCU khởi động lại. |

QoS 1 của Publisher không đảm bảo MCU đã thực thi lệnh; nó chỉ cung cấp cơ chế xác nhận ở mức truyền MQTT. Kết quả nghiệp vụ từ MCU được tiếp nhận ở luồng Subscriber riêng.

### 5.4. WebSocket

WebSocket được tích hợp qua NestJS Gateway và Socket.IO. Mục đích là để Server chủ động gửi kết quả xử lý về Frontend, thay vì giữ HTTP request mở để chờ MCU hoặc yêu cầu FE liên tục gọi API kiểm tra.

Khi FE kết nối, gửi JWT trong `handshake.auth.token`. Gateway xác minh token, lấy user ID và đưa socket vào room `user_{userId}`, rồi gửi event `ready`. Token không hợp lệ thì ngắt kết nối. Nhiều kết nối của cùng người dùng có thể nhận thông báo trong cùng room.

Khi Subscriber nhận được message từ MCU, nó xác định chủ sở hữu và gửi event WebSocket tới đúng room. Các event tương ứng với tên message trong bảng MQTT ở trên, ngoại trừ yêu cầu lấy thời gian `REFRESH_TIME_REQUEST` chỉ được trả lời qua MQTT, không phát event cùng tên tới FE. Nội dung event thường gồm ID MCU, GPIO hoặc Device ID, trạng thái và thông báo tùy nghiệp vụ.

WebSocket chỉ dùng để đẩy kết quả, không thay thế REST API. Khi mất kết nối hoặc cần đọc lại dữ liệu đã lưu, FE có thể gọi catalog và các API GET. Gateway hiện không có hàng đợi thông báo để phát lại các event đã bỏ lỡ.

## 6. Một số quy trình nghiệp vụ tổng hợp

### 6.1. Đưa thiết bị mới vào hệ thống

Admin đăng ký loại MCU, MCU và cấp quyền sở hữu. Người dùng tạo Device logic qua `/device`, khai báo mô tả qua `/tag/description` hoặc bổ sung tag thủ công. Sau đó chọn MCU và GPIO để gửi yêu cầu gắn thiết bị. Chỉ khi MCU xác nhận tạo liên kết thành công, Device mới chính thức được gắn GPIO trong database và FE nhận thông báo kết quả.

### 6.2. Điều khiển nhiều thiết bị có lập lịch

Ví dụ: “Sau 10 phút bật đèn phòng khách trong 30 phút”. Management Server nhận câu lệnh, gọi NLP Server lấy intent, tag và thời gian, tìm các đèn phù hợp nhất, chuyển delay thành 600 giây và duration thành 1800 giây. Server gửi từng lệnh MQTT theo MCU/GPIO, lưu lịch cho từng Device sau khi publish. MCU quản lý thời điểm bắt đầu và kết thúc, còn phản hồi xử lý lệnh được chuyển về FE qua WebSocket.

### 6.3. Khôi phục sau khi MCU khởi động lại

Khi nhận `RESTORE_STATE_REQUEST`, Server xác định MCU và người sở hữu, lấy danh sách Device đã liên kết từ database, gửi lần lượt `CREATE_DEVICE_REQUEST` để thiết lập lại GPIO. Liên kết không đầy đủ được đưa về `unbind`. Sau đó Server xóa toàn bộ lịch đã lưu của các Device thuộc danh sách này, thông báo cho người dùng danh sách lịch bị xóa và gửi thời gian hiện tại về MCU.

Phiên bản mới chủ động không khôi phục lịch cũ sau khi MCU khởi động lại. Lý do là lịch có thể đã thực thi trước lúc mất nguồn; tạo lại lịch có nguy cơ thực thi hai lần. Việc khôi phục liên kết ở đây là gửi yêu cầu, không đợi đủ ACK rồi mới thông báo hoàn tất.

## 7. Các đánh đổi và giới hạn hiện tại

### 7.1. Các lựa chọn thiết kế

- Tạo liên kết phải có xác nhận MCU, nhưng tháo liên kết ưu tiên Server để người dùng không bị phụ thuộc vào MCU đã hỏng hoặc mất mạng.
- Lịch được lưu/xóa ngay sau publish thành công, không đợi ACK thực thi. Một Device chỉ có một lịch; lệnh bật/tắt tức thời sẽ thay thế và xóa lịch cũ.
- Đồng bộ Device ưu tiên database, còn đồng bộ Schedule lấy phần giao của hai phía. Khi MCU khởi động lại, xóa lịch cũ thay vì chạy lại.
- Không lưu ON/OFF hoặc quản lý online/offline ở database; `QUERY_STATUS` chưa có nghiệp vụ riêng.
- Tìm Device bằng số nhóm tag khớp cao nhất, không dùng độ tương đồng ngữ nghĩa. Các thiết bị đồng điểm được điều khiển cùng nhau, kể cả khi câu lệnh có tag không khớp.
- Bộ phân tích lịch giới hạn ở các cụm giờ/phút/giây, dùng giờ 24h và ngày local hiện tại. Chưa xử lý đầy đủ hôm sau, sáng/chiều/tối, lịch qua nửa đêm hoặc lịch lặp. Mỗi Device nhận một command riêng.

### 7.2. Những điểm cần lưu ý nếu mở rộng hoặc triển khai thực tế

Đây là các điểm phát hiện khi đọc source, không khẳng định người xây dựng đã chủ động chấp nhận tất cả chúng.

- Nhiều MQTT command ID là chuỗi cố định. Pending binding được đối chiếu theo MCU/GPIO, không theo một ID duy nhất cho mỗi request; ACK đến muộn hoặc message lặp có thể gây nhầm lẫn. Nếu publish lệnh gắn bị lỗi, Device vẫn có thể ở `pending` đến khi người dùng giải phóng.
- Các bước publish và lưu database không nằm trong cùng transaction. Lệnh nhiều Device có thể thành công một phần. Lịch trên database có thể tồn tại dù MCU báo lỗi; đồng bộ được dùng để xử lý một phần chênh lệch.
- Đồng bộ GPIO chỉ xét có/không có GPIO, không so sánh metadata của GPIO đã khớp. Đồng bộ lịch chỉ xét GPIO và cờ active, không đối chiếu toàn bộ tham số thời gian/action. Thông báo đồng bộ thành công có nghĩa đã đối chiếu và gửi các yêu cầu cần thiết, không phải tất cả MCU đã xác nhận hoàn tất.
- Chưa thấy tác vụ định kỳ tự xóa lịch theo `expiresAt`, tự đồng bộ toàn bộ MCU hoặc xử lý timeout pending. Chưa thấy kiểm tra đầy đủ các tổ hợp thời gian xung đột, mốc quá khứ và giới hạn GPIO vật lý trên Server.
- Các API xóa Device/User/MCU và sửa tên/loại Device chủ yếu cập nhật database, không tự cập nhật cấu hình trên phần cứng. Giới hạn phần cứng (như số Device tối đa của ESP32) chưa được kiểm tra rõ trong luồng bind của Server.
- Một vài chi tiết triển khai cần rà soát: PrismaService tham chiếu `$connect`/`$disconnect` nhưng chưa gọi hàm; Joi khai báo `WT_ISSUER` trong khi JWT đọc `JWT_ISSUER`; NLP Client ghi header `Context-Type` thay vì `Content-Type`. Gateway kiểm tra chữ ký JWT nhưng không kiểm tra lại tài khoản/role trong database như HTTP Guard. Cần kiểm tra cấu hình Broker/ACL khi triển khai để bảo vệ nguồn message MQTT.

## 8. Kết luận

Management Server sau refactoring tập trung các nghiệp vụ quản lý và điều phối hệ thống vào một ứng dụng NestJS. NLP Server phụ trách phân tích ngôn ngữ, Prisma phụ trách truy cập dữ liệu, MQTT phục vụ giao tiếp với MCU và WebSocket chuyển kết quả bất đồng bộ về Frontend. Việc chia module theo nghiệp vụ và tách luồng gửi lệnh khỏi luồng nhận phản hồi giúp chương trình dễ theo dõi, dễ mở rộng và giảm việc phải phối hợp qua nhiều Server như thiết kế cũ.

---

**Phạm vi tài liệu:** Dựa trên mã TypeScript trong `src(5).zip`, `schema.prisma` trong `prisma.zip` và danh sách thư viện trong `requirements.txt` (NestJS 11, Node.js 22.14.0, Prisma 6.12.0). Ưu tiên logic đang triển khai hơn comment, Swagger hoặc tài liệu thiết kế cũ khi có khác biệt. Tài liệu được lập bằng phân tích mã nguồn tĩnh, chưa build/chạy Server, chưa kiểm thử database, MQTT Broker, NLP Server hay firmware thực tế.
