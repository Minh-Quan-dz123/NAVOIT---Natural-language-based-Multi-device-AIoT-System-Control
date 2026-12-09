// 3. Microcontroller
// model Microcontroller {
//   id         Int      @id @default(autoincrement())
//   macAddress String
//   createAt   DateTime @default(now())

//   // khóa ngoại
//   userId Int?
//   user   User? @relation(fields: [userId], references: [id])

//   microcontrollerTypeId Int
//   microcontrollerType   MicrocontrollerType @relation(fields: [microcontrollerTypeId], references: [id])
import { IsNotEmpty, IsString, IsMACAddress, MaxLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";


export class CreateMicrocontrollerDto
{
    @ApiProperty({ example: "AA:BB:CC:DD:EE:FF", description: "Địa chỉ MAC của vi điều khiển" })
    @IsNotEmpty()
    @IsString()
    @IsMACAddress()
    macAddress!: string;

    @ApiProperty({ example: "esp32", description: "Tên loại vi điều khiển", maxLength: 64 })
    @IsNotEmpty()
    @IsString()
    @MaxLength(64)
    microcontrollerType!: string;
}
