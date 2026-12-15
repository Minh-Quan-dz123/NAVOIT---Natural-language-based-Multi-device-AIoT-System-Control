import { Controller, Get, Post, Patch, Delete, Body, Param, ParseIntPipe, UseGuards, SetMetadata, HttpCode } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from "@nestjs/swagger";

import { DeviceTypeService } from "./deviceType.service";
import { CreateDeviceTypeDto, UpdateDeviceTypeDto } from "./dto/create-updateDeviceType.dto";

import { JwtAuthGuard } from "../../guards/jwtGuard/jwtAuth.guard";
import { RoleGuard } from "../../guards/roleGuard/roleAuth.guard";

@ApiTags("DeviceType")
@ApiBearerAuth()
@ApiResponse({ status: 401, description: "Unauthorized" })
@ApiResponse({ status: 403, description: "Forbidden" })
@UseGuards(JwtAuthGuard, RoleGuard)
@SetMetadata("roles", ["user", "admin"])
@Controller("devicetype")
export class DeviceTypeController
{
    constructor(private readonly deviceTypeService: DeviceTypeService){}

    // 1. POST /devicetype: Tạo loại thiết bị - Admin
    @Post()
    @SetMetadata("roles", ["admin"])
    @ApiOperation({ summary: "Tạo loại thiết bị" })
    @ApiResponse({ status: 201, description: "Tạo thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 409, description: "Loại thiết bị đã tồn tại" })
    create(@Body() dto: CreateDeviceTypeDto)
    {
        return this.deviceTypeService.create(dto);
    }

    // 2. GET /devicetype: Lấy danh sách loại thiết bị - JWT
    @Get()
    @ApiOperation({ summary: "Lấy danh sách loại thiết bị" })
    @ApiResponse({ status: 200, description: "Lấy danh sách thành công" })
    findAll()
    {
        return this.deviceTypeService.findAll();
    }

    // 3. GET /devicetype/{id}: Lấy chi tiết loại thiết bị - JWT
    @Get(":id")
    @ApiOperation({ summary: "Lấy chi tiết loại thiết bị" })
    @ApiParam({ name: "id", type: Number, example: 1 })
    @ApiResponse({ status: 200, description: "Lấy thông tin thành công" })
    @ApiResponse({ status: 404, description: "Không tìm thấy loại thiết bị" })
    findOne(@Param("id", ParseIntPipe) id: number)
    {
        return this.deviceTypeService.findOne(id);
    }

    // 4. PATCH /devicetype/{id}: Cập nhật loại thiết bị - Admin
    @Patch(":id")
    @SetMetadata("roles", ["admin"])
    @ApiOperation({ summary: "Cập nhật loại thiết bị" })
    @ApiParam({ name: "id", type: Number, example: 1 })
    @ApiResponse({ status: 200, description: "Cập nhật thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 404, description: "Không tìm thấy loại thiết bị" })
    @ApiResponse({ status: 409, description: "Tên loại thiết bị đã tồn tại" })
    update(@Param("id", ParseIntPipe) id: number, @Body() dto: UpdateDeviceTypeDto)
    {
        return this.deviceTypeService.update(id, dto);
    }

    // 5. DELETE /devicetype/{id}: Xóa loại thiết bị - Admin
    @Delete(":id")
    @HttpCode(204)
    @SetMetadata("roles", ["admin"])
    @ApiOperation({ summary: "Xóa loại thiết bị" })
    @ApiParam({ name: "id", type: Number, example: 1 })
    @ApiResponse({ status: 204, description: "Xóa thành công" })
    @ApiResponse({ status: 404, description: "Không tìm thấy loại thiết bị" })
    @ApiResponse({ status: 409, description: "Loại thiết bị đang được sử dụng" })
    remove(@Param("id", ParseIntPipe) id: number)
    {
        return this.deviceTypeService.remove(id);
    }
}