import { Injectable, NotFoundException, ConflictException, BadRequestException,} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDeviceDto, UpdateDeviceDto } from './dto/device.dto';
import { Prisma } from '../../../generated/prisma/client';
import { BindingStatus } from '../../../generated/prisma/enums';

@Injectable()
export class DeviceService
{
    constructor(private readonly prismaService: PrismaService) {}

    // 0. helper
    private handleError(error: unknown): never
    {
        if (error instanceof Prisma.PrismaClientKnownRequestError)
        {
            if (error.code === "P2002")
                throw new ConflictException("Thiết bị đã tồn tại");

            if (error.code === "P2025")
                throw new NotFoundException("Không tìm thấy thiết bị");

            if (error.code === "P2003")
                throw new ConflictException("Thiết bị đang được sử dụng");
        }

        throw error;
    }

    // deviceName!: string; // mặc dù trong db là ? nhưng kệ, vẫn bắt buộc tạo tên
    // deviceTypeId!: number;
    // microcontrollerId?: number;
    // gpio?: number;

    // 1. Tạo thiết bị
    async create(userId: number, dto: CreateDeviceDto)
    {
        dto.deviceName = dto.deviceName.trim().toLowerCase();
        if (!dto.deviceName) throw new BadRequestException("Tên thiết bị không được để trống");
        // B1. kiểm tra loại thiết bị có tồn tại ko
        // B2. kiểm tra vi điều khiển thuộc sở hữu của user này ko nếu tồn tại
       
        // B3. oke thì tạo
        
        const deviceType = await this.prismaService.deviceType.findUnique({where: {id : dto.deviceTypeId}});
        if(!deviceType) throw new NotFoundException("Không tồn tại loại thiết bị này");

        
        try
        {
            return await this.prismaService.device.create({
                data: {
                    ...dto,
                    userId: userId
                }
            })
        }
        catch (error)
        {
            this.handleError(error);
        }
        
    }

    // 2. GET /device: Lấy toàn bộ thiết bị của người dùng - JWT
    async getAll(userId: number)
    {
        return this.prismaService.device.findMany({
            where: { userId: userId },
            orderBy: {id: 'asc'}
        });
    }

    // 3. GET /device/{id}: Lấy chi tiết thiết bị – JWT
    async getDeviceById(userId: number, id: number)
    {
        const device = await this.prismaService.device.findFirst({
            where: { id: id, userId: userId },
        });
        if (!device) throw new NotFoundException('Không tìm thấy thiết bị');

        return device;
    }

    // 4. PATCH /device/{id}: Cập nhật thông tin thiết bị - JWT
    // deviceName?: string;
    // deviceTypeId?: number;
    async update(userId: number, id: number, dto: UpdateDeviceDto)
    {
        // chuẩn hóa xíu
        if(dto.deviceName != null)
        {
            dto.deviceName = dto.deviceName.trim().toLowerCase();
            if(!dto.deviceName) throw new BadRequestException("Tên thiết bị không được để trống");
        }

        // B1. kiểm tra user này có sở hữu deviceId đó ko
        // B2. nếu update deviceTypeId thì kiểm tra deviceTypeId có tồn tại chưa
        // deviceName thì trùng cũng đc ko sao
        const device = await this.prismaService.device.findUnique({where: {id: id, userId: userId}});
        if(!device) throw new NotFoundException("Không tìm thấy device này của user này");

        if(dto.deviceTypeId != null)
        {
            const devType = await this.prismaService.deviceType.findUnique({where: {id: dto.deviceTypeId}});
            if(!devType) throw new NotFoundException("Không tìm thấy loại thiết bị này");
        }

        try
        {
            return await this.prismaService.device.update({
                where: { id: id, userId: userId },
                data: dto,
            });
        }
        catch (error)
        {
            this.handleError(error);
        }
    }

    // 5. DELETE /device/{id}: Xóa thiết bị – JWT, xóa luôn cả schedule
    async remove(userId: number, id: number)
    {
        try
        {
            return await this.prismaService.$transaction(async (tx) =>
            {
                const device = await tx.device.findUnique({where: {id: id, userId: userId}});
                if(!device) throw new NotFoundException("Không tìm thấy thiết bị");

                await tx.schedule.deleteMany({where: {deviceId: id}});
                return await tx.device.delete({where: {id: id, userId: userId}});
            });
        }
        catch (error)
        {
            this.handleError(error);
        }
    }

    // 6. PATCH /device/{id}/unbind: ngưng trạng thái pending của device 
    async unbind(userId: number, id: number)
    {
        try
        {
            return await this.prismaService.$transaction(async (tx) =>
            {
                // B1. Kiểm tra thiết bị thuộc sở hữu của user
                const device = await tx.device.findUnique({where: {id: id, userId: userId}});
                if(!device) throw new NotFoundException("Không tìm thấy thiết bị của người dùng");

                // B2. Kiểm tra trạng thái pending
                if(device.bindingStatus !== BindingStatus.pending) throw new ConflictException("Thiết bị không ở trạng thái pending");

                // B3. Kiểm tra thiết bị đã không được cập nhật trong ít nhất 13 giây
                const deltaTime = Date.now() - device.updateAt.getTime();

                if(deltaTime < 13000) throw new ConflictException("Thiết bị chưa hết thời gian chờ liên kết");

                // B4. Ngưng quá trình liên kết
                const result = await tx.device.updateMany({ // vì có thể là 0 device nên dùng Many
                    where: {
                        id: id,
                        userId: userId,
                        bindingStatus: BindingStatus.pending,
                        updateAt: device.updateAt,
                        pendingCommandId: device.pendingCommandId
                    },
                    data: {
                        bindingStatus: BindingStatus.unbind,
                        microcontrollerId: null,
                        gpio: null,
                        pendingCommandId: null
                    }
                });

                // Kiểm tra thiết bị có bị thay đổi bởi luồng khác không
                // Khi sử dụng updateMany(), Prisma không trả về bản ghi được cập nhật mà trả về số lượng bản ghi đã được cập nhật.
                if(result.count === 0) throw new ConflictException("Trạng thái thiết bị vừa bị thay đổi");

                return await tx.device.findUniqueOrThrow({where: {id: id}});
            });
        }
        catch(error)
        {
            this.handleError(error);
        }
    }

}