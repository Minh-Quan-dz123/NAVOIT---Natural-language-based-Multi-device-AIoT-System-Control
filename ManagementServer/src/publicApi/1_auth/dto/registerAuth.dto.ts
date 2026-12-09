import { IsNotEmpty, IsOptional, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterAuthDto
{
    @ApiProperty({ example: 'minhquan', description: 'Tên đăng nhập' })
    @IsNotEmpty()
    @IsString()
    username!: string;

    @ApiProperty({ example: 'Password123', description: 'Mật khẩu', minLength: 8, maxLength: 64 })
    @IsNotEmpty()
    @IsString()
    @MinLength(8)
    @MaxLength(64)
    password!: string;

    @ApiPropertyOptional({ example: '0912345678', description: 'Số điện thoại' })
    @IsOptional()
    @IsString()
    phone?: string;
}