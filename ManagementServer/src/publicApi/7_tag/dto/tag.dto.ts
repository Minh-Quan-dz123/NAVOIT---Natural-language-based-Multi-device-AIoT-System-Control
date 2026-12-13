import { IsString, IsNumber, IsNotEmpty, IsOptional, IsInt, MinLength, Min, Matches } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

// 1. Put và create /tag/description - jwt
export class PutDescription
{
    @ApiProperty({
        type: String,
        example: "Bóng đèn phòng con gái ở tầng 1",
        description: "Mô tả một thiết bị",
        required: true,
    })
    @IsNotEmpty()
    @IsString()
    @MinLength(1)
    @Matches(/\S/)
    description!: string;

    @ApiProperty({
        type: 'integer',
        example: 2,
        description: "Là id của thiết bị đang được mô tả",
        required: true,
        minimum: 1,
    })
    @IsNotEmpty()
    @IsInt()
    @Min(1)
    deviceId!: number;
}

export class CreateTag
{
    @ApiProperty({
        type: String,
        example: "Nhà bếp",
        description: "Là một từ khóa mô tả đặc điểm, vị trí,... của thiết bị",
        required: true,
    })
    @IsNotEmpty()
    @IsString()
    @MinLength(1)
    @Matches(/\S/)
    tagValue!:string;

    @ApiPropertyOptional({
        type: 'integer',
        example: 2,
        description: "Là id của nhóm thẻ này, có thể để rỗng nếu thẻ trên là thuộc nhóm mới",
        required: false,
        minimum: 1,
    })
    @IsOptional()
    @IsInt()
    @Min(1)
    groupTagId?: number;

    @ApiProperty({
        type: 'integer',
        example: 2,
        description: "Là id thiết bị đang được mô tả bởi các Tags",
        required: true,
        minimum: 1,
    })
    @IsNotEmpty()
    @IsInt()
    @Min(1)
    deviceId!: number
}

// model Tag {
//   id        Int      @id @default(autoincrement())
//   userId    Int
//   value     String
//   createdAt DateTime @default(now())

//   // khóa ngoại
//   taggroupId Int
//   tagGroup   TagGroup @relation(fields: [taggroupId], references: [id])

//   @@unique([userId, value])
//   @@index([userId])
//   @@index([taggroupId])
// }
// model TagGroup {
//   id        Int      @id @default(autoincrement())
//   createdAt DateTime @default(now())

//   // khóa ngoại
//   userId Int
//   user   User @relation(fields: [userId], references: [id])

//   tags    Tag[]
//   devices Device[] // prisma tự tạo bảng ánh xạ N-N

//   @@index([userId])
// }
