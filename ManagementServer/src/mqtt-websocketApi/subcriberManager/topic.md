# MQTT PROTOCOL – GIAO TIẾP GIỮA SERVER VÀ MCU

## 1. Cấu trúc topic

iot/{mcu_type}/{version}/{mac}/{direction}/{type}

- mcu_type: Loại vi điều khiển (esp32, esp8266,...).
- version: Phiên bản giao thức (v1).
- mac: Địa chỉ MAC của vi điều khiển, không chứa dấu ":".
- direction: Nguồn gửi (FROM_SV, FROM_ESP32,...).
- type: command hoặc configuration.

Tổng cộng: 4 cấu trúc topic, 8 nhóm giao tiếp, 15 loại message.
Các message bên dưới được sắp xếp theo command_id tăng dần trong từng hướng truyền.

---

## 2. SERVER → ESP32 (7 message)

### 2.1. REFRESH_TIME_RESPONSE

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_SV/configuration

Message:
```json
{
    "command": "REFRESH_TIME_RESPONSE",
    "command_id": "00011",
    "microcontroller_id": "D8BFC0800FA0",
    "current_time": 1796346000
}
```

### 2.2. CREATE_DEVICE_REQUEST

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_SV/command

Message:
```json
{
    "command": "CREATE_DEVICE_REQUEST",
    "command_id": "CMD_001",
    "microcontroller_id": "D8BFC0800FA0",
    "gpio": 25,
    "device_type": "light",
    "device_name": "Đèn phòng khách",
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 2.3. DELETE_DEVICE_REQUEST

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_SV/command

Message:
```json
{
    "command": "DELETE_DEVICE_REQUEST",
    "command_id": "CMD_002",
    "microcontroller_id": "D8BFC0800FA0",
    "gpio": 25,
    "device_type": "light",
    "device_name": "Đèn phòng khách",
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 2.4. REFRESH_DEVICE_REQUEST

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_SV/command

Message:
```json
{
    "command": "REFRESH_DEVICE_REQUEST",
    "command_id": "CMD_003",
    "microcontroller_id": "D8BFC0800FA0",
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 2.5. DEVICE_CONTROL_REQUEST

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_SV/command

Message:
```json
{
    "command": "DEVICE_CONTROL_REQUEST",
    "command_id": "CMD_004",
    "microcontroller_id": "D8BFC0800FA0",
    "gpio": 25,
    "detail": {
        "action": "on",
        "duration": 1800,
        "scheduled_delay": 600,
        "scheduled_start_at": null,
        "scheduled_end_at": null
    },
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 2.6. REFRESH_SCHEDULE_REQUEST

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_SV/command

Message:
```json
{
    "command": "REFRESH_SCHEDULE_REQUEST",
    "command_id": "CMD_006",
    "microcontroller_id": "D8BFC0800FA0",
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 2.7. RESTORE_STATE_RESPONSE

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_SV/configuration

Message:
```json
{
    "command": "RESTORE_STATE_RESPONSE",
    "command_id": "RESTORE_001",
    "microcontroller_id": "D8BFC0800FA0",
    "status": "success",
    "message": "Devices and schedules restored"
}
```

---

## 3. ESP32 → SERVER (8 message)

### 3.1. REFRESH_TIME_REQUEST

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/configuration

Message:
```json
{
    "command": "REFRESH_TIME_REQUEST",
    "command_id": "00011",
    "microcontroller_id": "D8:BF:C0:80:0F:A0"
}
```

### 3.2. REFRESH_TIME_ACK

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/configuration

Message:
```json
{
    "command": "REFRESH_TIME_ACK",
    "command_id": "00011",
    "microcontroller_id": "D8:BF:C0:80:0F:A0",
    "status": "success",
    "message": "",
    "current_time": 1796346000
}
```

### 3.3. CREATE_DEVICE_RESPONSE

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/command

Message:
```json
{
    "command": "CREATE_DEVICE_RESPONSE",
    "command_id": "CMD_001",
    "microcontroller_id": "D8:BF:C0:80:0F:A0",
    "gpio": 25,
    "status": "success",
    "message": "",
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 3.4. DELETE_DEVICE_RESPONSE

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/command

Message:
```json
{
    "command": "DELETE_DEVICE_RESPONSE",
    "command_id": "CMD_002",
    "microcontroller_id": "D8:BF:C0:80:0F:A0",
    "gpio": 25,
    "status": "success",
    "message": "",
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 3.5. REFRESH_DEVICE_RESPONSE

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/command

Message:
```json
{
    "command": "REFRESH_DEVICE_RESPONSE",
    "command_id": "CMD_003",
    "microcontroller_id": "D8:BF:C0:80:0F:A0",
    "status": "success",
    "message": "",
    "device_count": 2,
    "gpios": [25, 26],
    "device_types": ["light", "fan"],
    "device_names": ["Đèn phòng khách", "Quạt trần"],
    "device_status": ["on", "off"],
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 3.6. DEVICE_CONTROL_RESPONSE

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/command

Message:
```json
{
    "command": "DEVICE_CONTROL_RESPONSE",
    "command_id": "CMD_004",
    "microcontroller_id": "D8:BF:C0:80:0F:A0",
    "gpio": 25,
    "status": "success",
    "message": "",
    "send_time": "2026-12-04T01:00:00Z"
}
```

### 3.7. REFRESH_SCHEDULE_RESPONSE

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/command

Message:
```json
{
    "command": "REFRESH_SCHEDULE_RESPONSE",
    "command_id": "CMD_006",
    "microcontroller_id": "D8:BF:C0:80:0F:A0",
    "status": "success",
    "message": "",
    "send_time": "2026-12-04T01:00:00Z",
    "time_valid": true,
    "current_time": 1796346000,
    "schedules": [
        {
            "gpio": 25,
            "active": true,
            "phase": 1,
            "start_at": 1796346600,
            "end_at": 1796348400,
            "start_status": "on",
            "end_status": "off"
        }
    ]
}
```

### 3.8. RESTORE_STATE_REQUEST

Topic: iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/configuration

Message:
```json
{
    "command": "RESTORE_STATE_REQUEST",
    "command_id": "RESTORE_001",
    "microcontroller_id": "D8BFC0800FA0"
}
```

---

## 4. Tổng hợp

| Direction     | command | configuration | Tổng |
|---------------|---------|---------------|------|
| SERVER → MCU  | 5       | 2             | 7    |
| MCU → SERVER  | 5       | 3             | 8    |
| Tổng          | 10      | 5             | 15   |

## 5. Quy ước và lưu ý

- command: Xác định loại message để phân loại xử lý.
- command_id: Định danh dùng để đối chiếu Request, Response và ACK.
- microcontroller_id: Định danh vi điều khiển bằng MAC.
- MAC trong payload cần được chuẩn hóa trước khi đối chiếu với topic và database.
- send_time: Thời gian gửi theo ISO 8601.
- duration, scheduled_delay: Đơn vị giây.
- current_time, scheduled_start_at, scheduled_end_at: Unix timestamp tính bằng giây.
- action: on, off hoặc cancel_schedule.
- REFRESH_TIME_ACK không yêu cầu Server gửi thêm Response.
- REFRESH_TIME_REQUEST, REFRESH_TIME_RESPONSE và REFRESH_TIME_ACK sử dụng chung command_id.
- RESTORE_STATE là nhóm giao tiếp dự kiến.
- Các command_id trong tài liệu chỉ là giá trị minh họa.
- Giữ nguyên cấu trúc topic và payload theo thiết kế hiện tại, chưa chuyển FROM_ESP32 thành FROM_MCU.