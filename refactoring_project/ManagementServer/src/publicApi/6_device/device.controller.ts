import { Controller, ParseIntPipe, SetMetadata } from '@nestjs/common';
import { DeviceService } from './device.service';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../guards/jwtGuard/jwtAuth.guard';
import { RoleGuard } from '../../guards/roleGuard/roleAuth.guard';
import {Post, Get, Patch, Delete, Req, Body, Param} from '@nestjs/common';
import { CreateDeviceDto, UpdateDeviceDto } from './dto/device.dto';

import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody } from '@nestjs/swagger';


@ApiTags('Device')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Chưa xác thực' })
@ApiResponse({ status: 403, description: 'Không có quyền truy cập' })
@UseGuards(JwtAuthGuard, RoleGuard)
@Controller('device')
@SetMetadata("roles", ["user", "admin"])
export class DeviceController
{
    constructor(private readonly deviceService: DeviceService) {}

    // 1. POST /device: Tạo thiết bị - JWT
    @Post()
    @ApiOperation({ summary: 'Tạo thiết bị mới' })
    @ApiBody({ type: CreateDeviceDto })
    @ApiResponse({ status: 201, description: 'Tạo thiết bị thành công' })
    @ApiResponse({ status: 400, description: 'Dữ liệu không hợp lệ' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy loại thiết bị hoặc vi điều khiển' })
    @ApiResponse({ status: 409, description: 'GPIO đã được sử dụng hoặc vi phạm ràng buộc dữ liệu' })
    create(@Req() req: any, @Body() dto: CreateDeviceDto)
    {
        return this.deviceService.create(req.user.id, dto);
    }
    // 2. GET /device: Lấy toàn bộ thiết bị của người dùng - JWT
    @Get()
    @ApiOperation({ summary: 'Lấy toàn bộ thiết bị của người dùng' })
    @ApiResponse({ status: 200, description: 'Lấy danh sách thiết bị thành công' })
    getAll(@Req() req: any)
    {
        return this.deviceService.getAll(req.user.id);
    }
    // 3. GET /device/{id}: Lấy chi tiết thiết bị – JWT
    @Get(':id')
    @ApiOperation({ summary: 'Lấy chi tiết thiết bị theo ID' })
    @ApiParam({ name: 'id', type: Number, example: 1, description: 'ID thiết bị' })
    @ApiResponse({ status: 200, description: 'Lấy thông tin thiết bị thành công' })
    @ApiResponse({ status: 400, description: 'ID không hợp lệ' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị của người dùng' })
    getById(@Req() req: any, @Param('id', ParseIntPipe) id: number)
    {
       return this.deviceService.getDeviceById(req.user.id, id);
    }


    // 4. PATCH /device/{id}: Cập nhật thông tin thiết bị - JWT
    @Patch(':id') 
    @ApiOperation({ summary: 'Cập nhật thông tin thiết bị' })
    @ApiParam({ name: 'id', type: Number, example: 1, description: 'ID thiết bị' })
    @ApiBody({ type: UpdateDeviceDto })
    @ApiResponse({ status: 200, description: 'Cập nhật thiết bị thành công' })
    @ApiResponse({ status: 400, description: 'Dữ liệu không hợp lệ' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị hoặc loại thiết bị' })
    @ApiResponse({ status: 409, description: 'Vi phạm ràng buộc dữ liệu' })
    update(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDeviceDto)
    {
        return this.deviceService.update(req.user.id, id, dto);
    }

    // 5. DELETE /device/{id}: Xóa thiết bị – JWT
    @Delete(':id')
    @ApiOperation({ summary: 'Xóa thiết bị theo ID' })
    @ApiParam({ name: 'id', type: Number, example: 1, description: 'ID thiết bị' })
    @ApiResponse({ status: 200, description: 'Xóa thiết bị thành công' })
    @ApiResponse({ status: 400, description: 'ID không hợp lệ' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị của người dùng' })
    remove(@Req() req: any, @Param('id', ParseIntPipe) id: number)
    {
        return this.deviceService.remove(req.user.id, id);
    }

    // 6. PATCH /device/{id}/unbind: ngưng trạng thái pending của device - chỉ được làm sau 
    // 13 giây ko đợi được message của mqtt (nhưng đoạn này ta đổi thành 13 giây ko có thay đổi gì - cho dễ)
    @Patch(':id/unbind')
    @ApiOperation({ summary: 'Ngưng quá trình liên kết của thiết bị' })
    @ApiParam({ name: 'id', type: Number, example: 1, description: 'ID thiết bị' })
    @ApiResponse({ status: 200, description: 'Ngưng liên kết thiết bị thành công' })
    @ApiResponse({ status: 400, description: 'ID không hợp lệ' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị của người dùng' })
    @ApiResponse({ status: 409, description: 'Thiết bị không ở trạng thái pending hoặc chưa đủ 13 giây' })
    unbind(@Req() req: any, @Param('id', ParseIntPipe) id: number)
    {
        return this.deviceService.unbind(req.user.id, id);
    }
}