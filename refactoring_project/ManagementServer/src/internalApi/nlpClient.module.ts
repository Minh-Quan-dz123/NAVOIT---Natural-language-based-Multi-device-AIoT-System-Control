import { Module } from "@nestjs/common";
import { NlpClientService } from "./nlpClient.service";
@Module({
    providers: [NlpClientService],
    exports: [NlpClientService]
})
export class NlpClientModule {}