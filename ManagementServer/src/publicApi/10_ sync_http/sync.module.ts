import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { SyncScheduleService } from "./service/syncSchedule.service";
import { SyncDeviceService } from "./service/syncDevice.service";
import { SyncController } from "./sync.controller";
import { MqttPublisherModule } from "../../mqtt-websocketApi/publisherManager/mqttPublisher.module";

@Module({
    imports: [PrismaModule,  MqttPublisherModule],
    providers: [SyncScheduleService, SyncDeviceService],
    controllers: [SyncController],
    exports: [SyncDeviceService]
})
export class SyncHttpModule {}