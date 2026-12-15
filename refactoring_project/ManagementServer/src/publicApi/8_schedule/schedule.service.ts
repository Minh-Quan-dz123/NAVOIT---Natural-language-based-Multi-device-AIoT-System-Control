import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class ScheduleService
{
    constructor(private readonly prismaService: PrismaService){}

    // Hàm hỗ trợ chuyển BigInt sang number để trả về JSON
    private convertSchedule<T extends {
        scheduledStartAt: bigint | null;
        scheduledEndAt: bigint | null;
        expiresAt: bigint | null;
    }>(schedule: T)
    {
        return {
            ...schedule,
            scheduledStartAt: schedule.scheduledStartAt === null ? null : Number(schedule.scheduledStartAt),
            scheduledEndAt: schedule.scheduledEndAt === null ? null : Number(schedule.scheduledEndAt),
            expiresAt: schedule.expiresAt === null ? null : Number(schedule.expiresAt),
        };
    }

    // 1. GET /schedule: Lấy toàn bộ lịch của user
    async getAll(userId: number)
    {
        const schedules = await this.prismaService.schedule.findMany({
            where: {
                device: {userId: userId},
            },
            include: {
                device: {
                    include: {
                        deviceType: true,
                        microcontroller: {
                            include: {microcontrollerType: true},
                        },
                    },
                },
            },
            orderBy: {id: "asc"},
        });

        return schedules.map(schedule => this.convertSchedule(schedule));
    }

    // 2. GET /schedule/:id: Lấy lịch theo ID
    async getById(userId: number, scheduleId: number)
    {
        const schedule = await this.prismaService.schedule.findFirst({
            where: {
                id: scheduleId,
                device: {userId: userId},
            },
            include: {
                device: {
                    include: {
                        deviceType: true,
                        microcontroller: {
                            include: {microcontrollerType: true},
                        },
                    },
                },
            },
        });

        if(!schedule) throw new NotFoundException("Không tìm thấy lịch");

        return this.convertSchedule(schedule);
    }

    // 3. GET /schedule/device/:id: Lấy lịch của một device
    async getByDevice(userId: number, deviceId: number)
    {
        const device = await this.prismaService.device.findUnique({
            where: {
                id: deviceId,
                userId: userId,
            },
            include: {schedule: true},
        });

        if(!device) throw new NotFoundException("Không tìm thấy thiết bị");

        // Thiết bị không có lịch thì trả về null
        if(!device.schedule) return null;

        return this.convertSchedule(device.schedule);
    }

    // 4. GET /schedule/microcontroller/:id
    // Lấy toàn bộ lịch của các device thuộc MCU
    async getByMicrocontroller(userId: number, mcuId: number)
    {
        const mcu = await this.prismaService.microcontroller.findUnique({
            where: {
                id: mcuId,
                userId: userId,
            },
        });

        if(!mcu) throw new NotFoundException("Không tìm thấy vi điều khiển");

        const schedules = await this.prismaService.schedule.findMany({
            where: {
                device: {
                    userId: userId,
                    microcontrollerId: mcuId,
                },
            },
            include: {
                device: {
                    include: {deviceType: true},
                },
            },
            orderBy: {id: "asc"},
        });

        return schedules.map(schedule => this.convertSchedule(schedule));
    }
}