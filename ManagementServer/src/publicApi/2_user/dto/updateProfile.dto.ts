import { IsOptional, IsString} from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class UpdateProfileDto
{
    @ApiPropertyOptional({ example: "user2", description: "Tên đăng nhập mới" })
    @IsOptional()
    @IsString()
    username?: string;

    @ApiPropertyOptional({ example: "0912345678", description: "Số điện thoại mới" })
    @IsOptional()
    @IsString()
    phone?: string;
}