import { IsString, IsNotEmpty, Matches } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class PostNaturalCommand
{
    @ApiProperty({
        type: String,
        example: "Bật đèn phòng khách sau 10 phút",
        description: "Câu lệnh ngôn ngữ tự nhiên dùng để điều khiển thiết bị",
        required: true,
        minLength: 1,
    })
    @IsString()
    @IsNotEmpty()
    @Matches(/\S/, {message: "Câu lệnh không được chỉ chứa khoảng trắng"})
    naturalCommand!: string;
}