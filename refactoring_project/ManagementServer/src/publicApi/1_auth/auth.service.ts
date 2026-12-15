import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { JwtService } from "@nestjs/jwt";

import { RegisterAuthDto } from "./dto/registerAuth.dto";
import { LoginAuthDto } from "./dto/loginAuth.dto";

import { Prisma } from "../../../generated/prisma/client";

import * as b from "bcrypt"

import { ConflictException , InternalServerErrorException, UnauthorizedException} from "@nestjs/common";

@Injectable()
export class AuthService
{
    constructor(
        private readonly prismaService: PrismaService,
        private readonly jwtService: JwtService,
    ){}

    // 1 POST auth/register
    async register(dto: RegisterAuthDto)
    {
        // B1 kiểm tra username đã tồn tại chưa, phone(nếu có) đã tồn tại chưa
        // B2 tạo user rồi trả về mã thành công, try catch để bắt lỗi
        const user = await this.prismaService.user.findUnique({where: {username: dto.username}});
        if(user) throw new ConflictException("Đã tồn tại username này rồi");

        if(dto.phone != null )
        {
            const user = await this.prismaService.user.findUnique({where: {phone: dto.phone}});
            if(user) throw new ConflictException("Số điện thoại đã tồn tại");
        }

        try
        {
            const hashPassword = await b.hash(dto.password, 10);
            return await this.prismaService.user.create({
                data: {
                    username: dto.username,
                    password: hashPassword,
                    phone: dto.phone,
                },
                select: {
                    username: true,
                    id: true,
                    phone: true,
                    role: true
                }
            })
        }
        catch(error)
        {
            if(error instanceof Prisma.PrismaClientKnownRequestError)
            {
                throw new InternalServerErrorException(`Lỗi hệ thống - Register - ${error.code}`);
            }
            else console.log(error);
            throw new InternalServerErrorException(`Lỗi hệ thống - Register`);
        }
    }

    // 2 POST auth/login
    async login(dto: LoginAuthDto)
    {
        // B1. check {username} tồn tại ko, rồi so sánh password
        // B2. có thì tạo access_token {sub, role}
        // B3. trả về {access_token, token_type}

        const user = await this.prismaService.user.findUnique({where: {username: dto.username}})
        if(!user) throw new UnauthorizedException("Tên tài khoản không tồn tại");

        const checkPw = await b.compare(dto.password, user.password);
        if(!checkPw) throw new UnauthorizedException("Mật khẩu không đúng");

        // tạo access_token
        const access_token = await this.jwtService.signAsync({sub: user.id, role: user.role});

        return {
            access_token: access_token,
            token_type: 'Bearer',
        }
    }
    
}