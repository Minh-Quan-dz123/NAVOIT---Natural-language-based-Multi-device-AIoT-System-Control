// // 5. device // quan hệ với user, microcontroller, devicetype, taggroup, schedule
// enum BindingStatus {
//   unbind
//   pending
//   binded
// }

// model Device {
//   id          Int      @id @default(autoincrement())
//   gpio        Int?
//   description String?
//   deviceName  String?
//   createAt    DateTime @default(now())

//   bindingStatus    BindingStatus @default(unbind)
//   pendingCommandId String?       @unique

//   // khóa ngoại
//   userId Int
//   user   User @relation(fields: [userId], references: [id])

//   microcontrollerId Int?
//   microcontroller   Microcontroller? @relation(fields: [microcontrollerId], references: [id])

//   deviceTypeId Int
//   deviceType   DeviceType @relation(fields: [deviceTypeId], references: [id])

//   // quan hệ
//   tagGroups TagGroup[]

//   schedule Schedule?

//   @@unique([microcontrollerId, gpio]) // 1 microcontroller + 1 gpio xác định 1 device duy nhất
//   //constraints
//   @@index([userId])
//   @@index([deviceTypeId])
// }

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsInt, IsOptional, Min, MaxLength} from 'class-validator';

export class CreateDeviceDto 
{
    @ApiProperty({ 
        type: String,
        description: "Tên của thiết bị",
        example: 'Đèn phòng khách', 
        maxLength: 150 ,
        required: true,
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    deviceName!: string; // mặc dù trong db là ? nhưng kệ, vẫn bắt buộc tạo tên

    @ApiProperty({ 
        type: 'integer',
        description: "Id của loại thiết bị",
        example: 2, 
        minimum: 1 ,
        required: true,
    })
    @IsInt()
    @Min(1)
    @IsNotEmpty()
    deviceTypeId!: number;

    
}

export class UpdateDeviceDto 
{
    @ApiPropertyOptional({
        type: String,
        description: 'Tên mới của thiết bị. Nếu không cung cấp thì giữ nguyên tên hiện tại.',
        example: 'Đèn phòng ngủ',
        nullable: false,
        minLength: 1,
        maxLength: 150,
        pattern: '\\S',
    })    
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    deviceName?: string;

    @ApiPropertyOptional({
        type: 'integer',
        description: 'ID của loại thiết bị mới. Loại thiết bị phải tồn tại trong hệ thống. Nếu không cung cấp thì giữ nguyên loại thiết bị hiện tại.',
        example: 3,
        nullable: false,
        minimum: 1,
    })    
    @IsOptional()
    @IsInt()
    @Min(1)
    deviceTypeId?: number;
}

