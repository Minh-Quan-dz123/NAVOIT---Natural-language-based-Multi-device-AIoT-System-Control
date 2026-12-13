import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateMicrocontrollerDto } from "./dto/createMicrocontroller.dto";
import { UpdateProfileMicrocontrollerDto } from "./dto/updateProfileMicrocontroller.dto";
import { UpdateOwnerMicrocontrollerDto } from "./dto/updateOwnerMicrocontroller.dto";
import { BindingStatus, Role } from "../../../generated/prisma/enums";

@Injectable()
export class MicrocontrollerService
{
    constructor(private readonly prismaService: PrismaService){}

    // 1. POST /microcontroller: Tạo vi điều khiển - Admin
    async create(dto: CreateMicrocontrollerDto, role: Role)
    {
        // B1. từ microcontrollerType: string lấy ra MicrocontrollerType
        // B2. kiểm tra vi điều khiển này tồn tại chưa @@unique([microcontrollerTypeId, macAddress])
        // B3. chưa thì mới kiểm tra
        if(role!=Role.admin) throw new ForbiddenException("Bạn không có quyền truy cập");

        const mct = await this.prismaService.microcontrollerType.findUnique({where: {typeName: dto.microcontrollerType.toLowerCase()}})
        if(!mct) throw new NotFoundException("Không tồn tại loại vi điều khiển này");

        //kiểm tra tồn tại hay chưa
        const mc = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    macAddress: dto.macAddress.replace(/:/g, '').toUpperCase(),
                    microcontrollerTypeId: mct.id,
                }
            }
        })
        if(mc) throw new ConflictException("Đã tồn tại vi điều khiển này rồi");

        // oke hết thì tạo
        return await this.prismaService.microcontroller.create({
            data: {
                macAddress: dto.macAddress.replace(/:/g, '').toUpperCase(),
                microcontrollerTypeId: mct.id,
            },
            include: {microcontrollerType: true},
        })
    }

    // 2. GET /microcontroller/: Lấy danh sách vi điều khiển - JWT của user
    async getByJwt(idJwt: number)
    {
        return await this.prismaService.microcontroller.findMany({
            where: {userId: idJwt},
            include: {microcontrollerType: true},
            orderBy: { id: "asc" },
        });
    }

    // 3. GET /microcontroller/admin: lấy của toàn hệ thống - chỉ admin
    async getAll(role: Role)
    {
        if(role != Role.admin) throw new ForbiddenException("Bạn không có quyền truy cập");
        return await this.prismaService.microcontroller.findMany({
            include: {microcontrollerType: true},
            orderBy: { id: "asc" },
        });    
    }

    // 4. GET /microcontroller/{id}?microcontrollerTypeId={mctId}: Lấy 1 vi điều khiển cụ thể là - user thì lấy của mìn
    async getById(mcId: number, mctId: number, userId: number)
    {
        const mc = await this.prismaService.microcontroller.findUnique({
            where: {id: mcId, userId: userId, microcontrollerTypeId: mctId},
            include: {microcontrollerType: true},
        });

        if(!mc) throw new NotFoundException("Không tìm thấy vi điều khiển");

        return mc;
    }

    // 5. GET /microcontroller/{id}/devices?microcontrollerTypeId={mctId}: lấy danh sách thiết bị đang liên kết với vi điều khiển này - JWT
    async getDevices(mcId: number, mctId: number, userId: number)
    {
        const mc = await this.prismaService.microcontroller.findUnique({
            where: {
                id: mcId,
                microcontrollerTypeId: mctId,
                userId: userId,
            },
            select: {
                devices: {
                    orderBy: { id: "asc" }
                }
            },
        })
        if(!mc) throw new NotFoundException("Không tìm thấy vi điều khiển");
        return mc.devices;
    }

    // 6. PATCH /microcontroller/{id}?microcontrollerTypeId={mctId}: Cập nhật thông tin quan trọng cho vi điều khiển như – Admin
    // {
    //     microcontrollerType!: string;
    //     macAddress!: string;
    // }
    async updateProfile(mcId: number, mctId: number, role: Role, dto: UpdateProfileMicrocontrollerDto)
    {
        // b1. kiểm tra admin
        // b2. kiểm tra xem có tồn tại vi điều khiển hiện tại ko (mcId, mctId)
        // b3. kiểm ra xem thông tin update có trùng vs vi điều khiển khác ko (type và mac)
        // b4. cập nhât
        if(role != Role.admin) throw new ForbiddenException("Bạn không có quyền truy cập");

        // b2
        const mc = await this.prismaService.microcontroller.findUnique({
            where: {
                id: mcId,
                microcontrollerTypeId: mctId,
            }
        })
        if(!mc) throw new NotFoundException("Không tìm thấy vi điều khiển này");

        // b3 kiểm tra loại vi điều khiển của update mới có tồn tại ko
        const mct = await this.prismaService.microcontrollerType.findUnique({where: {typeName: dto.microcontrollerType.toLowerCase()}});
        if(!mct) throw new NotFoundException("Loại vi điều khiển ko tồn tại");

        // sau đó kiểm tra xem thông tin mới có trùng với vi điều khiển khác ko
        const mc2 = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    microcontrollerTypeId: mct.id,
                    macAddress: dto.macAddress.replace(/:/g, '').toUpperCase(),
                }
            }
        })
        if(mc2 && (mc2.id !== mc.id) ) throw new ConflictException("Thông tin đã trùng với vi điều khiển khác");

        return await this.prismaService.microcontroller.update({
            where: {
                id: mcId,
                microcontrollerTypeId: mctId,
            },
            data: {
                microcontrollerTypeId: mct.id,
                macAddress: dto.macAddress.replace(/:/g, '').toUpperCase()
            },
            include: {microcontrollerType: true},
        })
    }

    // 7. PATCH /microcontroller/{id}/owner?microcontrollerTypeId={mctId}: Cấp hoặc chuyển quyền sở hữu vi điều khiển – Admin
    //newOwner!: number;
    async updateOwner(mcId: number, mctId: number,role: Role, dto: UpdateOwnerMicrocontrollerDto)
    {
        // B1. kiểm tra role admin
        // B2. kiểm tra tồn tại vdk này ko, tồn tại userId đó ko
        // B3. update, khi chuyển quyền sở hữu thì yêu cầu chủ cũ thực hiện xóa liên kết thiết bị trên đó
        // nếu server check thấy mcu vẫn có các device thì ko cho chuyển
        if(role != Role.admin) throw new ForbiddenException("Không có quyền truy cập");
        
        // b2
        const mc = await this.prismaService.microcontroller.findUnique({
            where: {
                id: mcId,
                microcontrollerTypeId: mctId,
            }
        })
        if(!mc) throw new NotFoundException("Không tồn tại vi điều khiển này");
        
        // check userId
        const user = await this.prismaService.user.findUnique({where: {id: dto.newOwner}});
        if(!user) throw new NotFoundException("Không tồn tại người dùng này");

        // khi chuyển quyền sở hữu
        const device = await this.prismaService.device.findFirst({
            where: {microcontrollerId: mcId},
        })
        if(device) throw new BadRequestException("Không cho chuyển quyền sở hữu khi thiết bị trên vi điều khiển chưa được tháo liên kết")

        return await this.prismaService.microcontroller.update({
            where: {
                id: mcId,
                microcontrollerTypeId: mctId,
            },
            data: {
                userId: dto.newOwner,
            }
        })
    }

    // 8. DELETE /api/microcontroller/{id}?microcontrollerTypeId={mctId}: Xóa vi điều khiển - Admin
    async delete(mcId: number, mctId: number,role: Role)
    {
        // B1. kiểm tra quền amdin
        // B2. xóa luôn, nếu ko tồn tại thì cx ko sao
        // nhưng trước khi xóa MCU phải đặt các chân gpio của device liên kết về null và trạng thái liên kết (bindingStatus)
        // dùng transaction
        if(role != Role.admin) throw new ForbiddenException("Không có quyền truy cập");


        return await this.prismaService.$transaction(async (tx) =>
        {
            // B2. Kiểm tra MCU có tồn tại không
            const mcu = await tx.microcontroller.findFirst({
                where: {
                    id: mcId,
                    microcontrollerTypeId: mctId,
                }
            });

            if(!mcu) return {count: 0};

            // B3. Xóa liên kết của tất cả Device thuộc MCU
            await tx.device.updateMany({
                where: {microcontrollerId: mcId},
                data: {
                    microcontrollerId: null,
                    gpio: null,
                    bindingStatus: BindingStatus.unbind,
                    pendingCommandId: null,
                }
            });

            // B4. Xóa MCU
            return await tx.microcontroller.deleteMany({
                where: {
                    id: mcId,
                    microcontrollerTypeId: mctId,
                }
            });
        });
    }
}


// model Microcontroller {
//   id         Int      @id @default(autoincrement())
//   macAddress String
//   createAt   DateTime @default(now())

//   devices Device[]

//   // khóa ngoại
//   userId Int?
//   user   User? @relation(fields: [userId], references: [id])

//   microcontrollerTypeId Int
//   microcontrollerType   MicrocontrollerType @relation(fields: [microcontrollerTypeId], references: [id])

//   // constraints
//   // 1 tất cả microcontroller thuộc 1 loại, ko được trùng macAddress (khác loại thì vẫn trùng được)
//   @@unique([microcontrollerTypeId, macAddress])
//   // 2. index hỗ trợ tìm kiếm nhanh
//   @@index([userId]) // từ userId lấy nhanh ra nhiều microcontroller của nó
//   @@index([microcontrollerTypeId]) // từ type id lấy nhanh ra nhiều microcontroller của nó
// }