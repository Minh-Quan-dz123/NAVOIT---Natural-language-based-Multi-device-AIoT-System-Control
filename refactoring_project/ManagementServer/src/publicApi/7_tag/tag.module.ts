import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { TagController } from "./tag.controller";
import { TagService } from "./tag.service";
import { NlpClientModule } from "../../internalApi/nlpClient.module";

@Module({
    imports: [
        PrismaModule,
        NlpClientModule,
    ],
    providers: [TagService],
    controllers: [TagController],
})
export class TagModule {}