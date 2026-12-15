import { IsNotEmpty, IsString, MinLength, MaxLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class UpdatePasswordDto
{

    @ApiProperty({ example: "12345678", description: "Mật khẩu cũ", minLength: 8, maxLength: 64 })
    @IsNotEmpty()
    @IsString()
    @MinLength(8)
    @MaxLength(64)
    oldPassword!: string;

    @ApiProperty({ example: "123456789", description: "Mật khẩu mới", minLength: 8, maxLength: 64 })
    @IsNotEmpty()
    @IsString()
    @MinLength(8)
    @MaxLength(64)
    newPassword!: string;
}