import { Module } from "@nestjs/common";
import {MicrocontrollerTypeService} from "./microControllerType.service"
import { PrismaModule } from "../../prisma/prisma.module";
import { MicrocontrollerTypeController } from "./microControllerType.controller";
@Module({
    imports: [PrismaModule],
    providers: [MicrocontrollerTypeService],
    controllers: [MicrocontrollerTypeController],
})
export class MicrocontrollerTypeModule {}
