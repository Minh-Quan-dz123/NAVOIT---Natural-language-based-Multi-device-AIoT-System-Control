export class CreateDeviceResponseDto
{
    command!: string;
    command_id?: string;
    microcontroller_id!: string;
    gpio!: number;
    status!: string;
    message?: string;
    send_time?: string;
}

export class DeleteDeviceResponseDto
{
    command!: string;
    command_id?: string;
    microcontroller_id!: string;
    gpio!: number;
    status!: string;
    message?: string;
    send_time?: string;
}