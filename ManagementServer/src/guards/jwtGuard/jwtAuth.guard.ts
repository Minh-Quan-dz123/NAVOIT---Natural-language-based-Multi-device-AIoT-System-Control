import {Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../prisma/prisma.service";
import { readFileSync } from "fs";
import { Role } from "../../../generated/prisma/enums";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwtVerify"){}

@Injectable() // override hàm validate
export class JwtVerify extends PassportStrategy(Strategy, "jwtVerify")
{
    constructor(
        configService: ConfigService,
        private readonly prismaService: PrismaService,
    ){
        super({
            // 1 hàm lấy JWT, khóa, các loại JWT, có bỏ qua thời gian ko
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey: readFileSync(configService.getOrThrow<string>("JWT_PUBLIC_KEY_PATH")),
            algorithms: ['RS256'],
            ignoreExpiration: false,
            issuer: configService.getOrThrow<string>("JWT_ISSUER"),
        })
    }

    
    async validate(payload: {sub: number, role: Role})
    {
        // B1. kiểu tra sub và role => user ko, có thì oke luôn và trả về userId và role
        const user = await this.prismaService.user.findUnique({
            where: {
                id: payload.sub,
                role: payload.role,
            },
            select: {
                id: true,
                role: true,
            }
        })

        if(!user) throw new UnauthorizedException("Tài khoản không hợp lệ");
        return user; // nếu return {user} thì cần truy cập req.user.user sau đó
    }
}