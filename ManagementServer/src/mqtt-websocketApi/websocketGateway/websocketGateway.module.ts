import { Module } from "@nestjs/common";
import { WebSocketGatewayCustom } from "./websocketGateway.service";
@Module({
    providers: [WebSocketGatewayCustom],
    exports: [WebSocketGatewayCustom]
})
export class WebSocketGatewayModule {}