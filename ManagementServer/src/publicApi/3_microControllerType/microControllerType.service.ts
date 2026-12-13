import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Role } from "../../../generated/prisma/enums";
import {CreateMicrocontrollerType} from "./dto/createMicrocontrollerType.dto"
import {UpdateMicrocontrollerType} from "./dto/updateMicrocontrollerType.dto"

@Injectable()
export class MicrocontrollerTypeService
{
    constructor(private readonly prismaService: PrismaService){}

    // 1. tạo   - chỉ admin
    // 1 POST /microcontrollertype/
    async createMCT(role: Role, dto: CreateMicrocontrollerType)
    {
        dto.microcontrollerTypeName = dto.microcontrollerTypeName.trim().toLowerCase();
        if(role != Role.admin) throw new ForbiddenException("Không có quyền truy cập");
        
        const typeName = dto.microcontrollerTypeName;
        if(role === Role.admin)
        {
            // kiểm tra name đã tồn tại chưa, chưa thì ms cho tạo
            const mct = await this.prismaService.microcontrollerType.findUnique({
                where: {typeName: typeName},
            })
            if(mct != null) throw new ConflictException("Đã tồn tại loại Microcontroller này");

            return await this.prismaService.microcontrollerType.create({
                data: {typeName: typeName}
            })
        }
    }

    // 2. lấy theo id - user, admin đều được
    // 2 GET /microcontrollertype/{id}
    async getMCT(mctId: number)
    {
        const mct = await this.prismaService.microcontrollerType.findUnique({where: {id: mctId}});
        if(!mct) throw new NotFoundException("Không tìm thấy Microcontroller này");

        return mct;
    }

    // 3. lấy tất cả - user, admin đều được
    //  GET /microcontrollertype
    async getAllMCT()
    {
        return await this.prismaService.microcontrollerType.findMany({orderBy: { id: "asc" }});
    }

    // 4. sửa - chỉ admin
    // PATCH /microcontrollertype/{id}
    async update(id: number, dto: UpdateMicrocontrollerType, role: Role)
    {   
        dto.newmicrocontrollerTypeName = dto.newmicrocontrollerTypeName.trim().toLowerCase();


        if(role != Role.admin) throw new ForbiddenException("Không có quyền truy cập");

        const newTypeName = dto.newmicrocontrollerTypeName.toLowerCase();
        // kiểm tra tên mới đã tồn tại trước đó chưa, chưa thì mới sửa
        const mct = await this.prismaService.microcontrollerType.findUnique({
            where: {typeName: newTypeName},
        })
        if(mct) throw new ConflictException("Đã tồn tại loại Microcontroller rồi");

        // nếu chưa thì update
        return await this.prismaService.microcontrollerType.update({
            where: {id: id},
            data: {typeName: newTypeName},
        })
    }

    // 5. xóa - chỉ admin
    // DELETE /microcontrollertype/{id}
    async delete(id: number, role: Role)
    {
        if(role != Role.admin) throw new ForbiddenException("Không có quyền truy cập");
        return await this.prismaService.microcontrollerType.delete({where: {id: id}});
    }
    
}