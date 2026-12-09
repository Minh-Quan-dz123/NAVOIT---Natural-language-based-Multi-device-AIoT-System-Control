import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
export class UpdateMicrocontrollerType
{
    @ApiProperty({ example: "ESP32-S3", description: "Tên loại vi điều khiển mới", minLength: 1, maxLength: 64 })
    @IsNotEmpty()
    @IsString()
    @MinLength(1)
    @MaxLength(64)
    newmicrocontrollerTypeName!: string;
}

