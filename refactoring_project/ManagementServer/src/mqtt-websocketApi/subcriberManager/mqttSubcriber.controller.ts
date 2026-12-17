import { Controller } from "@nestjs/common";
import { MqttSubcriberService } from "./mqttSubcriber.service";
import { EventPattern } from "@nestjs/microservices";
import { Payload, Ctx, MqttContext } from "@nestjs/microservices";
import { PrismaService } from "../../prisma/prisma.service";

@Controller()
export class MqttSubcriberController
{
    constructor(
        private readonly mqttSubcriberService: MqttSubcriberService,
        private readonly prismaService: PrismaService,
    ) {}


    // iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/command
    //iot/esp32/v1/D8BFC0800FA0/FROM_ESP32/configuration

    @EventPattern('iot/+/v1/+/+/command',)
    async handleResponedCommand(@Ctx() context: MqttContext, @Payload() payload: any)
    {
        // B1. kiểm tra Payload có command ko
        if(!payload || typeof payload !== 'object' ||  Array.isArray(payload)) 
        {   console.log("Pay load không đúng dạng");
            return;
        }

        

        // B2. kiểm tra nguồn gửi
        const [iot, mcuType, version, mac, direction, command] = context.getTopic().split('/');
        // B2.1. kiểm tra mcyType có trong database ko
        // B2.2. có khớp mcuType vs direction ko
        // B2.3. có mac trong database ko
        // B2.4. kiểm tra các trường dữ liệu cần thiết
        // B2.5. tùy vào payload.command, đẩy vào luồng tương ứng
        
        // 2.1
        const microcontrollerType = await this.prismaService.microcontrollerType.findUnique({where: {typeName: mcuType}});
        if(!microcontrollerType) 
        {
            console.log("Chưa có loại vi điều khiển này trong dữ liệu");
            return;
        }

        // 2.2.
        const checkDirection = `FROM_${mcuType.toUpperCase()}`;
        if(direction != checkDirection) 
        { 
            console.log("Topic không đúng cú pháp");
            return;
        }

        // 2.3. 
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    macAddress: mac, 
                    microcontrollerTypeId: microcontrollerType.id,
                }
            }
        })
        if(!checkMcu) 
        { 
            console.log("Không tồn tại MCU này trong database");
            return;
        }

        // B2.4. kiểm tra các trường dữ liệu cần thiết
        if (typeof payload.command !== 'string') 
        {
            console.log("payload không có command");
            return;
        }
        if (typeof payload.microcontroller_id !== 'string')
        {
            console.log("payload không có mac của vi điều khiển");
            return;
        }
        if (typeof payload.status !== 'string') 
        {
            console.log("payload không có status");
            return;
        }

        // 2.4.5. kiểm tra MAC trong topic và payload có khớp nhau không
        const topicMac = mac.trim().replace(/[:-]/g, "").toUpperCase();
        const payloadMac = payload.microcontroller_id.trim().replace(/[:-]/g, "").toUpperCase();

        if(topicMac !== payloadMac)
        {
            console.log("MAC trong topic và payload không khớp");
            return;
        }

        // B2.5. tùy vào payload.command, đẩy vào luồng tương ứng
        // 1. mcu trả lời tạo liên kết thiết bị thành công ko - luồng server -> gửi đi ở 10_sync_http
        if(payload.command == "CREATE_DEVICE_RESPONSE") 
        {
            // Kiểm tra các trường cần trong message này
            if(!Number.isInteger(payload.gpio) || payload.gpio < 0) return;
            return this.mqttSubcriberService.handleCreateDeviceResponse(payload, microcontrollerType.id);
        }
            
        
        // 2. mcu trả lời đã xóa liên kết ch
        if(payload.command == "DELETE_DEVICE_RESPONSE") 
        {
            // Kiểm tra các trường cần trong message này
            if(!Number.isInteger(payload.gpio) || payload.gpio < 0) return;
            return this.mqttSubcriberService.handleDeleteDeviceResponse(payload, microcontrollerType.id);
        }

        // 3. mcu trả lời về refresh device 
        // REFRESH_DEVICE_REQUEST được Server gửi tới MCU để lấy danh sách toàn bộ thiết bị đang được quản lý thực tế 
        // trên MCU, sau đó MCU gửi reponse này về server, phục vụ kiểm tra và đồng bộ dữ liệu giữa Server và MCU - trừ lịch
        if(payload.command == "REFRESH_DEVICE_RESPONSE") 
        {
            return this.mqttSubcriberService.handleRefreshDeviceResponse(payload, microcontrollerType.id);
        }

        // 4. device controller - được ESP32 gửi về Server để xác nhận kết quả xử lý yêu 
        // cầu điều khiển thiết bị hoặc lịch hoạt động sau khi nhận
        if(payload.command == "DEVICE_CONTROL_RESPONSE") 
        {
            if(!Number.isInteger(payload.gpio) || payload.gpio < 0) return;
            return this.mqttSubcriberService.handleDeviceControlResponse(payload, microcontrollerType.id);
        }

        // 5. refresh schedule response
        if(payload.command == "REFRESH_SCHEDULE_RESPONSE") 
        {
            return this.mqttSubcriberService.handleRefreshScheduleResponse(payload, microcontrollerType.id);
        }

        
    }

    @EventPattern('iot/+/v1/+/+/configuration')
    async handleResponedConfiguration(@Ctx() context: MqttContext, @Payload() payload: any)
    {
        // B1. kiểm tra Payload có command ko
        if(!payload || typeof payload !== 'object') 
        {   console.log("Pay load không đúng dạng");
            return;
        }

        // B2. kiểm tra nguồn gửi
        const [iot, mcuType, version, mac, direction, configuration] = context.getTopic().split('/');
        // B2.1. kiểm tra mcyType có trong database ko
        // B2.2. có khớp mcuType vs direction ko
        // B2.3. có mac trong database ko
        // B2.4. kiểm tra các trường dữ liệu cần thiết
        // B2.5. tùy vào payload.command, đẩy vào luồng tương ứng
        
        // 2.1
        const microcontrollerType = await this.prismaService.microcontrollerType.findUnique({where: {typeName: mcuType}});
        if(!microcontrollerType) 
        {
            console.log("Chưa có loại vi điều khiển này trong dữ liệu");
            return;
        }

        // 2.2.
        const checkDirection = `FROM_${mcuType.toUpperCase()}`;
        if(direction != checkDirection) 
        { 
            console.log("Topic không đúng cú pháp");
            return;
        }

        // 2.3. 
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    macAddress: mac, 
                    microcontrollerTypeId: microcontrollerType.id,
                }
            }
        })
        if(!checkMcu) 
        { 
            console.log("Không tồn tại MCU này trong database");
            return;
        }

        // B2.4. kiểm tra các trường dữ liệu cần thiết
        if (typeof payload.command !== 'string') 
        {
            console.log("payload không có command");
            return;
        }
        if (typeof payload.microcontroller_id !== 'string')
        {
            console.log("payload không có mac của vi điều khiển");
            return;
        }

        // Bước	Hướng gửi	Command
        // 1	ESP32 → Server	REFRESH_TIME_REQUEST
        // 2	Server → ESP32	REFRESH_TIME_RESPONSE
        // 3	ESP32 → Server	REFRESH_TIME_ACK

        // 1.vi điều kiển chủ động gọi tới server để lấy thông tin thời gian hiện tại
        // {
        //     "command": "REFRESH_TIME_REQUEST",
        //     "command_id": "00011",
        //     "microcontroller_id": "D8:BF:C0:80:0F:A0"
        // }
        if(payload.command == "REFRESH_TIME_REQUEST")
        {
            return this.mqttSubcriberService.handleRefreshTimeRequest(checkMcu.id, checkMcu.microcontrollerTypeId);
        }

            
        // 2. ESP32 xác nhận là đã nhận được message trước đó rồi 
        // {
        //     "command": "REFRESH_TIME_ACK",
        //     "command_id": "00011",
        //     "microcontroller_id": "D8:BF:C0:80:0F:A0",
        //     "status": "success",
        //     "message": "",
        //     "current_time": 1796346000
        // }
        if(payload.command == "REFRESH_TIME_ACK")
        {
            if(payload.status == null || (typeof payload.status != 'string')) return;
            return this.mqttSubcriberService.handleRefreshTimeAck(checkMcu.id, payload.status);
        }


        // 3. Khi ESP32 khởi động lại, yêu cầu Server khôi phục thông tin thiết bị và lịch hoạt động đã lưu trong Database.
        // {
        //     "command": "RESTORE_STATE_REQUEST",
        //     "command_id": "RESTORE_001",
        //     "microcontroller_id": "D8BFC0800FA0"
        // }
        if(payload.command == "RESTORE_STATE_REQUEST")
        {
            if(typeof payload.command_id !== "string" || !payload.command_id.trim()) return;

            return this.mqttSubcriberService.handleRestoreStateRequest(checkMcu.id, checkMcu.microcontrollerTypeId, payload.command_id);
        }
    }
}