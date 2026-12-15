import { Module } from "@nestjs/common";
import { MqttSubcriberService } from "./mqttSubcriber.service";
import { MqttSubcriberController } from "./mqttSubcriber.controller";
import { PrismaModule } from "../../prisma/prisma.module";
import { MqttPublisherModule } from "../publisherManager/mqttPublisher.module";
import { WebSocketGatewayModule } from "../websocketGateway/websocketGateway.module";

@Module({
    imports: [
        PrismaModule, 
        MqttPublisherModule, 
        WebSocketGatewayModule,
    ],
    providers: [MqttSubcriberService],
    controllers: [MqttSubcriberController],
})
export class MqttSubcriberModule {}