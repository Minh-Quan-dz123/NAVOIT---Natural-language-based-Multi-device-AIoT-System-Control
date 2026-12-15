import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { JwtModule} from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { readFileSync } from "fs";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtVerify } from "../../guards/jwtGuard/jwtAuth.guard";

@Module({
    imports: [
        PrismaModule,
        JwtModule.registerAsync({
            global: true, // dùng cho websocket
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                privateKey: readFileSync(configService.getOrThrow<string>("JWT_PRIVATE_KEY_PATH"), 'utf8'),
                publicKey: readFileSync(configService.getOrThrow<string>("JWT_PUBLIC_KEY_PATH"), 'utf8'),

                signOptions: {
                    algorithm: configService.getOrThrow<'RS256'>("JWT_ALGORITHM"),
                    expiresIn: Number(configService.getOrThrow<number>("JWT_EXPIRES_IN")),
                    issuer: configService.getOrThrow<string>("JWT_ISSUER"),
                },

                verifyOptions: {
                    algorithms: [configService.getOrThrow<'RS256'>("JWT_ALGORITHM")],
                    issuer: configService.getOrThrow<string>("JWT_ISSUER"),
                }
            }),
        })
    ],
    providers: [AuthService, JwtVerify],
    controllers: [AuthController],
})
export class AuthModule{}