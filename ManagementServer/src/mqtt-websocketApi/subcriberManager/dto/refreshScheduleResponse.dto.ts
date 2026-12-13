export class ScheduleSnapshotDto
{
    gpio!: number;
    active!: boolean;
    phase!: number;     // ss 
    start_at!: number;
    end_at!: number;
    start_status!: string | null;
    end_status!: string | null;
}

export class RefreshScheduleResponseDto
{
    command!: string;
    command_id?: string;
    microcontroller_id!: string;
    status!: string;
    message?: string;
    send_time?: string;

    time_valid!: boolean;  // đã đồng bộ thời gian chưa
    current_time!: number; 
    schedules!: ScheduleSnapshotDto[];
}
// {
//     "command": "REFRESH_SCHEDULE_RESPONSE",
//     "command_id": "CMD_006",
//     "microcontroller_id": "D8:BF:C0:80:0F:A0",
//     "status": "success",
//     "message": "Schedule snapshot retrieved",
//     "send_time": "2026-12-12T14:00:00Z",
//     "time_valid": true,
//     "current_time": 1797084000,
//     "schedules": [
//         {
//             "gpio": 25,
//             "active": true,
//             "phase": 1,
//             "start_at": 1797084600,
//             "end_at": 1797085200,
//             "start_status": "on",
//             "end_status": "off"
//         },
//         {
//             "gpio": 26,
//             "active": false,
//             "phase": 3,
//             "start_at": 0,
//             "end_at": 0,
//             "start_status": null,
//             "end_status": null
//         }
//     ]
// }