import { PrismaClient } from "../../generated/prisma/client";
import { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Injectable } from "@nestjs/common";

@Injectable()
export class PrismaService  extends PrismaClient implements OnModuleDestroy, OnModuleInit
{
    async onModuleDestroy() {
        await this.$disconnect
    }
    async onModuleInit() {
        await this.$connect
    }
}