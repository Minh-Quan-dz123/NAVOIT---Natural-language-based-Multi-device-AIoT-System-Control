import { Injectable, NotFoundException, ConflictException } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client";

import { PrismaService } from "../../prisma/prisma.service";
import { CreateDeviceTypeDto, UpdateDeviceTypeDto } from "./dto/create-updateDeviceType.dto";

@Injectable()
export class DeviceTypeService
{
    constructor(private readonly prismaService: PrismaService){}

    // 1. Tạo loại thiết bị
    async create(dto: CreateDeviceTypeDto)
    {
        try
        {
            return await this.prismaService.deviceType.create({
                data: {
                    typeName: dto.typeName.trim().toLowerCase(),
                    allowedStatuses: dto.allowedStatuses?.map(x => x.trim().toUpperCase()),
                }
            });
        }
        catch (error)
        {
            this.handleError(error);
        }
    }

    // 2. Lấy danh sách loại thiết bị
    async findAll()
    {
        return await this.prismaService.deviceType.findMany({orderBy: { id: "asc" }});
    }

    // 3. Lấy chi tiết loại thiết bị
    async findOne(id: number)
    {
        const deviceType = await this.prismaService.deviceType.findUnique({where: { id }});
        if (!deviceType) throw new NotFoundException("Không tìm thấy loại thiết bị");

        return deviceType;
    }

    // 4. Cập nhật loại thiết bị
    async update(id: number, dto: UpdateDeviceTypeDto)
    {
        try
        {
            return await this.prismaService.deviceType.update({
                where: { id },
                data: {
                    typeName: dto.typeName?.trim().toLowerCase(),
                    allowedStatuses: dto.allowedStatuses?.map(x => x.trim().toUpperCase()),
                }
            });
        }
        catch (error)
        {
            this.handleError(error);
        }
    }

    // 5. Xóa loại thiết bị
    async remove(id: number)
    {
        try
        {
            await this.prismaService.deviceType.delete({where: { id }});
        }
        catch (error)
        {
            this.handleError(error);
        }
    }

    // 6. Xử lý lỗi Prisma
    private handleError(error: unknown): never
    {
        if (error instanceof Prisma.PrismaClientKnownRequestError)
        {
            if (error.code === "P2002")
                throw new ConflictException("Tên loại thiết bị đã tồn tại");

            if (error.code === "P2025")
                throw new NotFoundException("Không tìm thấy loại thiết bị");

            if (error.code === "P2003")
                throw new ConflictException("Loại thiết bị đang được sử dụng");
        }

        throw error;
    }
}