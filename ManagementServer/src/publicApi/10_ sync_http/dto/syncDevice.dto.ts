import { IsInt, Min } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class BindDeviceDto
{
    @ApiProperty({example: 1})
    @IsInt()
    @Min(1)
    deviceId!: number;

    @ApiProperty({example: 25})
    @IsInt()
    @Min(0)
    gpio!: number;
}

export class UnbindDeviceDto
{
    @ApiProperty({example: 1})
    @IsInt()
    @Min(1)
    deviceId!: number;
}