import { Module } from "@nestjs/common";
import {MicrocontrollerService} from "./microcontroller.service"
import { PrismaModule } from "../../prisma/prisma.module";
import { MicrocontrollerController } from "./microcontroller.controller";
@Module({
    imports: [PrismaModule],
    providers: [MicrocontrollerService],
    controllers: [MicrocontrollerController],
})
export class MicrocontrollerModule {}
