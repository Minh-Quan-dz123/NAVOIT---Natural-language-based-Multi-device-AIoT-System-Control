import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { NlpService } from "./nlp.service";
import { NlpController } from "./nlp.controller";
import { NlpClientModule } from "../../internalApi/nlpClient.module";
import { MqttPublisherModule } from "../../mqtt-websocketApi/publisherManager/mqttPublisher.module";


@Module({
    imports: [PrismaModule, NlpClientModule, MqttPublisherModule],
    providers: [NlpService],
    controllers: [NlpController],
})
export class NlpModule {}