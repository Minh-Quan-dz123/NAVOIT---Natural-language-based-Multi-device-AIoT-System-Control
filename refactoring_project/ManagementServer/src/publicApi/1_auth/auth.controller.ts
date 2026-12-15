import { Controller, Post, Body, HttpCode } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { AuthService } from "./auth.service";
import { LoginAuthDto } from "./dto/loginAuth.dto";
import { RegisterAuthDto } from "./dto/registerAuth.dto";

@ApiTags("Auth")
@Controller("auth")
export class AuthController
{
    constructor(private readonly authService: AuthService){}

    // 1. POST auth/register
    @Post("register")
    @ApiOperation({ summary: "Đăng ký tài khoản" })
    @ApiResponse({ status: 201, description: "Đăng ký thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 409, description: "Username hoặc số điện thoại đã tồn tại" })
    @ApiResponse({ status: 500, description: "Lỗi hệ thống" })
    async register(@Body() dto: RegisterAuthDto)
    {
        return await this.authService.register(dto);
    }

    // 2. POST auth/login
    @Post("login")
    @HttpCode(200)
    @ApiOperation({ summary: "Đăng nhập" })
    @ApiResponse({ status: 200, description: "Đăng nhập thành công" })
    @ApiResponse({ status: 400, description: "Dữ liệu không hợp lệ" })
    @ApiResponse({ status: 401, description: "Sai tên đăng nhập hoặc mật khẩu" })
    @ApiResponse({ status: 500, description: "Lỗi hệ thống" })
    async login(@Body() dto: LoginAuthDto)
    {
        return await this.authService.login(dto);
    }
}