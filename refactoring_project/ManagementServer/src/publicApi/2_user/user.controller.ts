import { Controller, UseGuards,
    Get, Post, Param, Req, Body, Delete,
    Patch, ParseIntPipe,
    SetMetadata, 
 } from "@nestjs/common";
import { UserService } from "./user.service";
import { RoleGuard } from "../../guards/roleGuard/roleAuth.guard";
import { JwtAuthGuard } from "../../guards/jwtGuard/jwtAuth.guard";
import { UpdatePasswordDto } from "./dto/updatePassword.dto";
import { UpdateProfileDto } from "./dto/updateProfile.dto";

import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from "@nestjs/swagger";
 
@ApiTags("User")
@ApiBearerAuth()
@Controller('user')
@UseGuards(JwtAuthGuard, RoleGuard)
@SetMetadata('roles', ["user", "admin"])
export class UserController
{
    constructor(private readonly userService: UserService){} 
    // 0. GET /user/catalog - Lấy toàn bộ thông tin của user - jwt - coi
    @Get('catalog')
    @ApiOperation({ summary: "Lấy toàn bộ thông tin quản lý của người dùng" })
    @ApiResponse({ status: 200, description: "Lấy thông tin thành công" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 404, description: "Không tìm thấy người dùng" })
    getCatalog(@Req() req: any)
    {
        return this.userService.getCatalog(req.user.id);
    }

    // 1. Lấy thông tin user theo id - jwt, admin
    // GET /user/{id}
    @Get(':id')
    @ApiOperation({ summary: "Lấy thông tin tài khoản theo ID" })
    @ApiResponse({ status: 200, description: "Lấy thông tin thành công" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 404, description: "Không tìm thấy tài khoản" })
    getUserById(@Param('id', ParseIntPipe) id: number, @Req() req: any )
    {
        return this.userService.getUserById(id, req.user.id, req.user.role);
    }

    // 2. Lấy danh sách user - admin
    // GET /user/
    @Get()
    @SetMetadata('roles', ['admin'])
    @ApiOperation({ summary: "Lấy danh sách tài khoản - Admin" })
    @ApiResponse({ status: 200, description: "Lấy danh sách thành công" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @SetMetadata('roles', ['admin'])
    getAll(@Req() req: any)
    {
        return this.userService.getAll(req.user.role);
    }

    // 3. xóa user  - jwt, admin
    // DELETE /user/{id}
    @Delete(':id')
    @ApiOperation({ summary: "Xóa tài khoản theo ID" })
    @ApiResponse({ status: 200, description: "Xóa tài khoản thành công" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 500, description: "Lỗi hệ thống" })
    delete(@Param('id', ParseIntPipe) id: number, @Req() req: any)
    {
        return this.userService.delete(id, req.user.id,req.user.role);
    }

    // 4. thay đổi thông tin tài khoản - username, phone - jwt , admin
    // PATCH /user/profile/{id}
    @Patch('/profile/:id')
    @ApiOperation({ summary: "Cập nhật thông tin tài khoản" })
    @ApiResponse({ status: 200, description: "Cập nhật thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    @ApiResponse({ status: 404, description: "Không tìm thấy tài khoản" })
    @ApiResponse({ status: 500, description: "Lỗi hệ thống" })
    updateProfile(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProfileDto, @Req() req: any)
    {
        return this.userService.updateProfile(id, req.user.id, req.user.role, dto);   
    }

    // 5. thay đổi password - jwt
    // PATCH /user/password
    @Patch('/password')
    @ApiOperation({ summary: "Thay đổi mật khẩu" })
    @ApiResponse({ status: 200, description: "Đổi mật khẩu thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 401, description: "JWT không hợp lệ hoặc mật khẩu cũ không đúng" })
    @ApiResponse({ status: 403, description: "Không có quyền truy cập" })
    updatePassword(@Body() dto: UpdatePasswordDto , @Req() req: any)
    {
        return this.userService.updatePassword(req.user.id, req.user.role, dto);
    }

    
}