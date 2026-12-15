import { Module } from "@nestjs/common";
import {DeviceTypeController} from "./deviceType.controller"
import { PrismaModule } from "../../prisma/prisma.module";
import {DeviceTypeService} from "./deviceType.service"
@Module({
    imports: [PrismaModule],
    providers: [DeviceTypeService],
    controllers: [DeviceTypeController],
})
export class DeviceTypeModule {}
