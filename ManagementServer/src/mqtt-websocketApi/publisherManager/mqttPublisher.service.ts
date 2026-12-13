import { Injectable, ServiceUnavailableException } from "@nestjs/common";

// mqtt publisher
import { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { MqttClient, connect } from "mqtt";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class MqttPublisherService implements OnModuleInit, OnModuleDestroy
{
    private mqttClient!: MqttClient;
    constructor(private configService: ConfigService){}

    onModuleInit()
    {
        this.mqttClient = connect(this.configService.getOrThrow<string>("MQTT_URL"), {
            username: this.configService.getOrThrow<string>("MQTT_USERNAME"),
            password: this.configService.getOrThrow<string>("MQTT_PASSWORD"),
            clientId: this.configService.getOrThrow<string>("MQTT_CLIENT_ID") + "-publisher",

            clean: true,
            reconnectPeriod: 2000,
            connectTimeout: 10000,
        });

        this.mqttClient.on("connect", () => {
            console.log("MQTT Publisher connected");
        });

        this.mqttClient.on("error", (error) => {
            console.error("MQTT Publisher error:", error.message);
        });
    
    }

    async onModuleDestroy()
    {
        await this.mqttClient.endAsync();
    }


    async CustomPublish(topic: string, payload: object, Qos: 0 | 1 | 2 = 1 )
    {
        if(!this.mqttClient?.connected) throw new ServiceUnavailableException("MQTT Publisher chưa kết nối");
        console.log("========== MQTT PUBLISH ==========");
        console.log("Topic:", topic);
        console.log("Payload:", JSON.stringify(payload, null, 4));
        console.log("QoS:", Qos);
        console.log("==================================");
        return await this.mqttClient.publishAsync(topic, JSON.stringify(payload), {qos: Qos})
    }
}