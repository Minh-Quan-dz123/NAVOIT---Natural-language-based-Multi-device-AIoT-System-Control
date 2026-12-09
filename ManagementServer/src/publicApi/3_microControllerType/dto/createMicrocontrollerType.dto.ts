import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
export class CreateMicrocontrollerType
{
    @ApiProperty({ example: "ESP32", description: "Tên loại vi điều khiển", minLength: 1, maxLength: 64 })
    @IsNotEmpty()
    @IsString()
    @MinLength(1)
    @MaxLength(64)
    microcontrollerTypeName!: string;
}