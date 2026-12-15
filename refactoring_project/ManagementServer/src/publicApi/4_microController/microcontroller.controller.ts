import { Controller, Delete, Get, Patch, Post, Body, Req, Param, Query, ParseIntPipe, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../guards/jwtGuard/jwtAuth.guard";
import { RoleGuard } from "../../guards/roleGuard/roleAuth.guard";
import { SetMetadata } from "@nestjs/common";

import { MicrocontrollerService } from "./microcontroller.service";
import { CreateMicrocontrollerDto } from "./dto/createMicrocontroller.dto";
import { UpdateProfileMicrocontrollerDto } from "./dto/updateProfileMicrocontroller.dto";
import { UpdateOwnerMicrocontrollerDto } from "./dto/updateOwnerMicrocontroller.dto";

import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiQuery } from "@nestjs/swagger";


@ApiTags("Microcontroller")
@ApiBearerAuth()
@Controller('microcontroller')
@UseGuards(JwtAuthGuard, RoleGuard)
@SetMetadata('roles', ['admin', 'user'])
export class MicrocontrollerController
{
    constructor(private readonly microcontrollerService: MicrocontrollerService){}

    // 1. POST /microcontroller: Tạo vi điều khiển - Admin
    @Post()
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Tạo vi điều khiển - Admin" })
    @ApiResponse({ status: 201, description: "Tạo vi điều khiển thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 404, description: "Không tồn tại loại vi điều khiển" })
    @ApiResponse({ status: 409, description: "Vi điều khiển đã tồn tại" })
    async create(@Body() dto: CreateMicrocontrollerDto, @Req() req: any)
    {
        return this.microcontrollerService.create(dto, req.user.role)
    }

    // 2. GET /microcontroller/: Lấy danh sách vi điều khiển - JWT của user
    @Get()
    @ApiOperation({ summary: "Lấy danh sách vi điều khiển của tài khoản hiện tại" })
    @ApiResponse({ status: 200, description: "Lấy danh sách thành công" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    async getByJwt(@Req() req: any)
    {
        return this.microcontrollerService.getByJwt(req.user.id);
    }

    // 3. GET /microcontroller/admin: lấy của toàn hệ thống - chỉ admin
    @Get('admin')
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Lấy toàn bộ vi điều khiển trong hệ thống - Admin" })
    @ApiResponse({ status: 200, description: "Lấy danh sách thành công" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    async getAll(@Req() req: any)
    {
        return this.microcontrollerService.getAll(req.user.role);
    }

    // 4. GET /microcontroller/{id}?microcontrollerTypeId={mctId}: Lấy các vi điều khiển có cùng id là - user thì lấy của mình
    @Get(':id')
    @ApiOperation({ summary: "Lấy thông tin vi điều khiển theo ID và loại" })
    @ApiQuery({ name: "microcontrollerTypeId", type: Number, required: true, example: 1, description: "ID loại vi điều khiển" })
    @ApiResponse({ status: 200, description: "Lấy thông tin thành công" })
    @ApiResponse({ status: 400, description: "Tham số không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 404, description: "Không tìm thấy vi điều khiển thuộc sở hữu của tài khoản" })
    async getById(
        @Param('id', ParseIntPipe) id: number, 
        @Req() req: any, 
        @Query('microcontrollerTypeId', ParseIntPipe) mctId: number)
    {
        return this.microcontrollerService.getById(id, mctId, req.user.id)
    }

    // 5. GET/microcontroller/{id}/devices?microcontrollerTypeId={mctId} lấy danh sách thiết bị đang liên kết với vi điều khiển này - JWT
    @Get(':id/devices')
    @ApiOperation({ summary: "Lấy danh sách thiết bị liên kết với vi điều khiển" })
    @ApiQuery({ name: "microcontrollerTypeId", type: Number, required: true, example: 1, description: "ID loại vi điều khiển" })
    @ApiResponse({ status: 200, description: "Lấy danh sách thiết bị thành công" })
    @ApiResponse({ status: 400, description: "Tham số không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 404, description: "Không tìm thấy vi điều khiển thuộc sở hữu của tài khoản" })
    async getDevices(
        @Param('id', ParseIntPipe) id: number, 
        @Req() req: any, 
        @Query('microcontrollerTypeId', ParseIntPipe) mctId: number
    )
    {
        return this.microcontrollerService.getDevices(id, mctId, req.user.id);
    }

    // 6. PATCH /microcontroller/{id}?microcontrollerTypeId={mctId}: Cập nhật thông tin quan trọng cho vi điều khiển như – Admin
    // {
    //     microcontrollerType!: string;
    //     macAddress!: string;
    // }
    @Patch(':id')
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Cập nhật thông tin vi điều khiển - Admin" })
    @ApiQuery({ name: "microcontrollerTypeId", type: Number, required: true, example: 1, description: "ID loại vi điều khiển hiện tại" })
    @ApiResponse({ status: 200, description: "Cập nhật thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 404, description: "Không tìm thấy vi điều khiển hoặc loại vi điều khiển" })
    @ApiResponse({ status: 409, description: "Thông tin trùng với vi điều khiển khác" })
    async updateProfile(
        @Param('id', ParseIntPipe) id: number, 
        @Req() req: any, 
        @Query('microcontrollerTypeId', ParseIntPipe) mctId: number,
        @Body() dto: UpdateProfileMicrocontrollerDto
    )
    {
        return this.microcontrollerService.updateProfile(id, mctId, req.user.role, dto);
    }

    // 7. PATCH /microcontroller/{id}/owner?microcontrollerTypeId={mctId}: Cấp hoặc chuyển quyền sở hữu vi điều khiển – Admin
    @Patch(':id/owner')
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Cấp hoặc chuyển quyền sở hữu vi điều khiển - Admin" })
    @ApiQuery({ name: "microcontrollerTypeId", type: Number, required: true, example: 1, description: "ID loại vi điều khiển" })
    @ApiResponse({ status: 200, description: "Cập nhật chủ sở hữu thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 404, description: "Không tìm thấy vi điều khiển hoặc chủ sở hữu mới" })
    async updateOwner(
        @Param('id', ParseIntPipe) id: number, 
        @Req() req: any, 
        @Query('microcontrollerTypeId', ParseIntPipe) mctId: number,
        @Body() dto: UpdateOwnerMicrocontrollerDto
    )
    {
        return this.microcontrollerService.updateOwner(id, mctId, req.user.role, dto);
    }

    // 8. DELETE /api/microcontroller/{id}?microcontrollerTypeId={mctId}: Xóa vi điều khiển - Admin
    @Delete(':id')
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Xóa vi điều khiển - Admin" })
    @ApiQuery({ name: "microcontrollerTypeId", type: Number, required: true, example: 1, description: "ID loại vi điều khiển" })
    @ApiResponse({ status: 200, description: "Trả về count: 1 nếu đã xóa, count: 0 nếu không tồn tại" })
    @ApiResponse({ status: 400, description: "Tham số không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 500, description: "Lỗi hệ thống" })
    async delete(
        @Param('id', ParseIntPipe) id: number, 
        @Req() req: any, 
        @Query('microcontrollerTypeId', ParseIntPipe) mctId: number
    )
    {
        return this.microcontrollerService.delete(id, mctId, req.user.role);
    }
}