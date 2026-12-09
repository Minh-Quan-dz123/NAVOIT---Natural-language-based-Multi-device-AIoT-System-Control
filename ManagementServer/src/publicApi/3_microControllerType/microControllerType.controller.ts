import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Req, SetMetadata} from "@nestjs/common";
import { MicrocontrollerTypeService } from "./microControllerType.service";
import { JwtAuthGuard } from "../../guards/jwtGuard/jwtAuth.guard";
import { RoleGuard } from "../../guards/roleGuard/roleAuth.guard";
import { UseGuards } from "@nestjs/common";
import { CreateMicrocontrollerType } from "./dto/createMicrocontrollerType.dto";
import { UpdateMicrocontrollerType } from "./dto/updateMicrocontrollerType.dto";

import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from "@nestjs/swagger";

@ApiTags("MicrocontrollerType")
@ApiBearerAuth()
@Controller('microcontrollertype')
@UseGuards(JwtAuthGuard, RoleGuard)
@SetMetadata('roles', ['user', 'admin'])
export class MicrocontrollerTypeController
{
    constructor(private readonly mcts: MicrocontrollerTypeService){}

    // 1. tạo   - chỉ admin
    // 1 POST /microcontrollertype/
    @Post()
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Tạo loại vi điều khiển - Admin" })
    @ApiResponse({ status: 201, description: "Tạo thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 409, description: "Loại vi điều khiển đã tồn tại" })
    async createMCT(@Req() req: any, @Body() dto: CreateMicrocontrollerType)
    {
        return this.mcts.createMCT(req.user.role, dto);
    }

    // 2. lấy theo id - user, admin đều được
    // 2 GET /microcontrollertype/{id}
    @Get(':id')
    @ApiOperation({ summary: "Lấy loại vi điều khiển theo ID" })
    @ApiResponse({ status: 200, description: "Lấy thông tin thành công" })
    @ApiResponse({ status: 400, description: "ID không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 404, description: "Không tìm thấy loại vi điều khiển" })
    async getMCT(@Param('id', ParseIntPipe) id: number)
    {
        return this.mcts.getMCT(id);
    }

    // 3. lấy tất cả - user, admin đều được
    //  GET /microcontrollertype
    @Get()
    @ApiOperation({ summary: "Lấy danh sách loại vi điều khiển" })
    @ApiResponse({ status: 200, description: "Lấy danh sách thành công" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    async getAllMCT()
    {
        return this.mcts.getAllMCT();   
    }

    // 4. sửa - chỉ admin
    // PATCH /microcontrollertype/{id}
    @Patch(':id')
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Cập nhật loại vi điều khiển - Admin" })
    @ApiResponse({ status: 200, description: "Cập nhật thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 409, description: "Tên loại vi điều khiển đã tồn tại" })
    @ApiResponse({ status: 500, description: "Lỗi hệ thống" })
    async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMicrocontrollerType, @Req() req: any)
    {
        return this.mcts.update(id, dto, req.user.role);
    }

    // 5. xóa - chỉ admin
    // DELETE /microcontrollertype/{id}
    @Delete(':id')
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Xóa loại vi điều khiển - Admin" })
    @ApiResponse({ status: 200, description: "Xóa thành công" })
    @ApiResponse({ status: 400, description: "ID không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 500, description: "Lỗi hệ thống" })
    async delete(@Param('id', ParseIntPipe) id: number, @Req() req: any)
    {
        return this.mcts.delete(id, req.user.role);
    }

}

