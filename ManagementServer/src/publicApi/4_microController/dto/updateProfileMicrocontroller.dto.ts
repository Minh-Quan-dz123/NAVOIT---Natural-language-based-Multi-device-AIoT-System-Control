import { IsNotEmpty, IsString, IsMACAddress, MinLength, MaxLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class UpdateProfileMicrocontrollerDto
{
    @ApiProperty({ example: "AA:BB:CC:DD:EE:FF", description: "Địa chỉ MAC mới của vi điều khiển" })
    @IsNotEmpty()
    @IsString()
    @IsMACAddress()
    macAddress!: string;

    @ApiProperty({ example: "esp32", description: "Tên loại vi điều khiển mới", minLength: 1, maxLength: 64 })
    @IsNotEmpty()
    @IsString()
    @MinLength(1)
    @MaxLength(64)
    microcontrollerType!: string;
}