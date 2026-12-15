export class RefreshDeviceResponseDto
{
    command!: string;
    command_id?: string;
    microcontroller_id!: string;

    status!: string;
    message?: string;

    gpios!: number[];
    device_types!: string[];
    device_names!: string[];
    device_status!: string[];
    device_count!: number;

    send_time?: string;
}

// {
//     "command": "REFRESH_DEVICE_RESPONSE",
//     "command_id": "CMD_003",
//     "microcontroller_id": "D8:BF:C0:80:0F:A0",
//     "status": "success",
//     "message": "Device list refreshed successfully",
//     "gpios": [25, 26, 27],
//     "device_types": ["light", "fan", "light"],
//     "device_names": ["Đèn phòng khách", "Quạt phòng ngủ", "Đèn nhà bếp"],
//     "device_status": ["on", "off", "on"],
//     "device_count": 3,
//     "send_time": "2026-12-12T13:46:00Z"
// }