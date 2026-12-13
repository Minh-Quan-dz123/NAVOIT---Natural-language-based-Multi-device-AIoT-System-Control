import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../prisma/prisma.service";
import { MqttPublisherService } from "../../../mqtt-websocketApi/publisherManager/mqttPublisher.service";


@Injectable()
export class SyncScheduleService {
    constructor(
        private readonly prismaService: PrismaService,
        private readonly mqttPublisherService: MqttPublisherService
    ){};
    // 1. tạo thì ở 9_nlp qua câu lệnh r

    // 2. xóa lịch thủ công
    // 'schedule/device/{id}' 
    async deleteSchedule(userId: number, deviceId: number)
    {
        // 1. kiểu tra quyền sở hữu
        // 2. kiểm tra nếu device còn liên kết thì phải call xuống vi điều khiển, đợi nó xác nhận rồi mới xóa (ở luồng nhận)
        //  nếu chưa có liên kết mà lại có schedule thì phải xóa schedule trên database ngay 
        // (nếu vi điều khiển có schedule của device này thì giải quyết ở api đồng bộ)
        // nhớ cần xóa lịch trên db
        const device = await this.prismaService.device.findUnique({where: {id: deviceId, userId: userId}},);
        if(!device) throw new ForbiddenException("Không có quyền truy cập");

        // nếu chưa có liên kết
        if(device.gpio == null || device.microcontrollerId == null)
        {
            await this.prismaService.device.update({
                where: {id: deviceId},
                data: {
                    gpio: null,
                    microcontrollerId: null, // tránh trường hợp 1 cái null 1 cái lại có giá trị,
                }
            })

            return await this.prismaService.schedule.deleteMany({where: {deviceId: device.id}});
        }

        // nếu có liên kết thì gửi message
        // Topic:
        // iot/esp32/v1/D8BFC0800FA0/FROM_SV/command


        // Message:
        // {
        //     "command": "DEVICE_CONTROL_REQUEST",
        //     "command_id": "CMD_005",
        //     "microcontroller_id": "D8BFC0800FA0",
        //     "gpio": 25,
        //     "detail": {
        //         "action": "cancel_schedule",
        //         "duration": null,
        //         "scheduled_delay": null,
        //         "scheduled_start_at": null,
        //         "scheduled_end_at": null
        //     },
        //     "send_time": "2026-12-12T08:16:00.000Z"
        // }

        const mcu = await this.prismaService.microcontroller.findUnique({
            where: {id: device.microcontrollerId, userId: userId},
            include: {microcontrollerType: true},
        });
        if(!mcu) throw new NotFoundException("Không tìm thấy vi điều khiển");

        // B4. Tạo Topic và Message MQTT
        const mac = mcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase();
        const topic = `iot/${mcu.microcontrollerType.typeName.toLowerCase()}/v1/${mac}/FROM_SV/command`;

        const messMQTT = {
            command: "DEVICE_CONTROL_REQUEST",
            command_id: "CMD_005",
            microcontroller_id: mac,
            gpio: device.gpio,
            detail: {
                action: "cancel_schedule",
                duration: null,
                scheduled_delay: null,
                scheduled_start_at: null,
                scheduled_end_at: null,
            },
            send_time: new Date().toISOString(),
        };

        // B5. Gửi yêu cầu xóa lịch xuống vi điều khiển
        await this.mqttPublisherService.CustomPublish(topic, messMQTT);
        
        await this.prismaService.schedule.deleteMany({
            where: {deviceId: device.id},
        });

        return {
            message: "Đã gửi yêu cầu xóa lịch tới vi điều khiển",
            command_id: messMQTT.command_id,
        };

    }

    // 3. api yêu cầu đồng bộ lịch của từng device trên vi điều khiển x
    // POST /sync/microcontroller/{id}/schedule
    async excuteSync(userId: number, mcuId: number)
    {
        // B1. kiểm tra quyền sở hữu user-mcu
        // B2. gửi message để lấy thông tin lịch trên vi điều khiển
        // B3. - luồng khác sẽ xử lý

        // B1. 
        const mcu = await this.prismaService.microcontroller.findUnique({
            where: {id: mcuId, userId: userId},
            include: {microcontrollerType: true},
        });
        if(!mcu) throw new ForbiddenException("Không có quyền truy cập");

        // B2. Gửi message để lấy thông tin lịch trên vi điều khiển
        const mac = mcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase();
        const topic = `iot/${mcu.microcontrollerType.typeName.toLowerCase()}/v1/${mac}/FROM_SV/command`;

        const messMQTT = {
            command: "REFRESH_SCHEDULE_REQUEST",
            command_id: "CMD_006",
            microcontroller_id: mac,
            send_time: new Date().toISOString(),
        };

        await this.mqttPublisherService.CustomPublish(topic, messMQTT);

        // B3. Luồng MQTT Subscriber sẽ tiếp nhận Response và xử lý đồng bộ
        return {
            message: "Đã gửi yêu cầu đồng bộ lịch tới vi điều khiển",
            command_id: messMQTT.command_id,
        };

        // iot/esp32/v1/D8BFC0800FA0/FROM_SV/command
        // Message – REFRESH_SCHEDULE_REQUEST:
        // {
        //     "command": "REFRESH_SCHEDULE_REQUEST",
        //     "command_id": "CMD_006",
        //     "microcontroller_id": "D8BFC0800FA0",
        //     "send_time": "2026-12-12T08:16:00.000Z"
        // }

    }
}

// // 6 lịch
// model Schedule {
//   id Int @id @default(autoincrement())

//   action String

//   delay            Int?
//   duration         Int?
//   scheduledStartAt BigInt?
//   scheduledEndAt   BigInt?

//   expiresAt BigInt?
//   createAt  DateTime @default(now())
//   updatedAt DateTime @updatedAt

//   // khóa ngoại
//   deviceId Int    @unique
//   device   Device @relation(fields: [deviceId], references: [id])
// }