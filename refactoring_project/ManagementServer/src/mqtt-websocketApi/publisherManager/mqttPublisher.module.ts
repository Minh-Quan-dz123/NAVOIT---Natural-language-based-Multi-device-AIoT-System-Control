import { Module } from "@nestjs/common";
import { MqttPublisherService } from "./mqttPublisher.service";

@Module({
    providers: [MqttPublisherService],
    exports: [MqttPublisherService],
})
export class MqttPublisherModule{}