// {
//     "command": "DEVICE_CONTROL_RESPONSE",
//     "command_id": "CMD_004",
//     "microcontroller_id": "D8:BF:C0:80:0F:A0",
//     "gpio": 25,
//     "status": "success",
//     "message": "Device controlled successfully",
//     "send_time": "2026-12-12T14:00:00Z"
// }
export class DeviceControlResponseDto
{
    command!: string;
    command_id?: string;
    microcontroller_id!: string;
    gpio!: number;
    status!: string;
    message?: string;
    send_time?: string;
}