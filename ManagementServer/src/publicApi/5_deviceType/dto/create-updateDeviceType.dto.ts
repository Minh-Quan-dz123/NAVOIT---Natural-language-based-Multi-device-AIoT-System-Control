// // 4. device type
// model DeviceType {
//   id              Int      @id @default(autoincrement())
//   typeName        String   @unique
//   allowedStatuses String[] @default([])

//   // quan hệ
//   devices Device[]
// }
import { IsString, IsNotEmpty, IsArray, IsOptional, Matches } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateDeviceTypeDto
{
    @ApiProperty({
        type: String,
        description: "Tên của loại thiết bị. Tên không được trùng với loại thiết bị đã tồn tại trong hệ thống.",
        example: "light",
        required: true,
        nullable: false,
        minLength: 1,
        pattern: "\\S",
    })
    @IsString()
    @IsNotEmpty()
    @Matches(/\S/) // chuỗi phải chứa ít nhất 1 ký tự ko phải khoảng trắng
    typeName!: string;

    @ApiPropertyOptional({
        type: [String],
        description: "Danh sách các trạng thái được hỗ trợ bởi loại thiết bị. Các trạng thái không được trùng nhau. Nếu không cung cấp thì mặc định là mảng rỗng.",
        example: ["ON", "OFF"],
        nullable: false,
        default: [],
        minItems: 0,
        uniqueItems: true,
    })
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    @IsNotEmpty({each: true})
    allowedStatuses?: string[];
}

export class UpdateDeviceTypeDto
{
    @ApiPropertyOptional({
        type: String,
        description: "Tên mới của loại thiết bị. Không được trùng với loại thiết bị khác. Nếu không cung cấp thì giữ nguyên tên hiện tại.",
        example: "fan",
        nullable: false,
        minLength: 1,
        pattern: "\\S",
    })
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @Matches(/\S/)
    typeName?: string;

    @ApiPropertyOptional({
        type: [String],
        description: "Danh sách trạng thái mới của loại thiết bị. Nếu không cung cấp thì giữ nguyên danh sách hiện tại. Nếu truyền mảng rỗng thì xóa toàn bộ trạng thái.",
        example: ["TURN_ON", "TURN_OFF", "CANCEL_SCHEDULE"],
        nullable: false,
        minItems: 0,
        uniqueItems: true,
    })
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    allowedStatuses?: string[];
}