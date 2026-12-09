import { IsNotEmpty, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginAuthDto
{
    @ApiProperty({ example: 'user1', description: 'Tên đăng nhập' })
    @IsNotEmpty()
    @IsString()
    username!: string;

    @ApiProperty({ example: '12345678', description: 'Mật khẩu', minLength: 8, maxLength: 64 })
    @IsNotEmpty()
    @IsString()
    @MinLength(8)
    @MaxLength(64)
    password!: string;
}