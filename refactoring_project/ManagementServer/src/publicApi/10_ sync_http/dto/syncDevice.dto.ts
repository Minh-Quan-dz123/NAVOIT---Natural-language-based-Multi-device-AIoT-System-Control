import { IsInt, IsNotEmpty, IsString, Min } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class BindDeviceDto
{
    @ApiProperty({example: 1})
    @IsInt()
    @Min(1)
    @IsNotEmpty()
    deviceId!: number;

    @ApiProperty({example: 25})
    @IsInt()
    @Min(0)
    @IsNotEmpty()
    gpio!: number;
}

export class UnbindDeviceDto
{
    @ApiProperty({example: 1})
    @IsInt()
    @Min(1)
    @IsNotEmpty()
    deviceId!: number;
}


export class ControlDeviceDto
{
    @ApiProperty({
        example: "on",
        description: "Lệnh điều khiển thiết bị, cần nhập đúng lệnh mà thiết bị này cho phép"
    })
    @IsNotEmpty()
    @IsString()
    action!: string;
}