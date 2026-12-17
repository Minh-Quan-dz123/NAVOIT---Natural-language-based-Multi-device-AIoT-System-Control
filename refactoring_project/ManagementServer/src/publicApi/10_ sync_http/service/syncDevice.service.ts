import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../prisma/prisma.service";
import { MqttPublisherService } from "../../../mqtt-websocketApi/publisherManager/mqttPublisher.service";
import { BindDeviceDto, ControlDeviceDto } from "../dto/syncDevice.dto";
import { BindingStatus } from "../../../../generated/prisma/enums";

@Injectable()
export class SyncDeviceService {
    constructor(
        private readonly prismaService: PrismaService,
        private readonly mqttPublisherService: MqttPublisherService
    ){};

    // 1. Gắn thiết bị với vi điều khiển
    //'microcontroller/:id/bind/device'
    async bindDevice(userId: number, mcuId: number, dto: BindDeviceDto)
    {
        // quy trình
        // B1. kiểm tra quyền sở hữu, user-mcu, user - device, kiểm tra nó đang pending ko và thiết bị khác có đang pending vs mcu-gpio này ko
        // B1.5. kiểm tra gpio đó đã được gắn chưa
        // B2. kiểm tra device đã có gpio chưa, BindingStatus ở trạng thái nào, có rồi return, ko cho đổi, yêu cầu user phải xóa liên kết đó trước
        // B3. Nếu ch có thì cập nhật BindingStatus và tạo message rồi gửi đi là được
        // khi thiết bị trả lời lại bằng message MQTT ở luồng response thì server mới cập nhật database
        // => đây gọi là ưu tiên trên mcu

        // B1.
        const device = await this.prismaService.device.findUnique({
            where: { id: dto.deviceId, userId: userId,},
            include: {deviceType: true},
        });
        if(!device) throw new NotFoundException("Không tìm thấy thiết bị này");

        // check xem nó có đang pending ko
        if(device.bindingStatus === BindingStatus.pending) throw new ConflictException("Thiết bị đang chờ xác nhận liên kết");

        // check device khác đang pending mcu và gpio này ko
        const mcu = await this.prismaService.microcontroller.findUnique({
            where: {id: mcuId, userId: userId},
            include: {microcontrollerType: true},
        });
        if(!mcu) throw new NotFoundException("Không tìm thấy vi điều khiển này");

        const checkPending = await this.prismaService.device.findUnique({where: {pendingCommandId: `[${mcuId}-${dto.gpio}]`}})
        if(checkPending) throw new ConflictException(`Thiết bị ${device.deviceName} đang đợi liên kết với GPIO ${dto.gpio} của vi điều khiển ${mcu.microcontrollerType.typeName} - Id: ${mcuId} `)

        // B1.5.
        const existDevice = await this.prismaService.device.findFirst({
            where: {
                gpio: dto.gpio,
                microcontrollerId: mcuId,
            }
        })
        if(existDevice) throw new ConflictException("GPIO này đã được sử dụng");

        // B2
        if(device.gpio !== null || device.microcontrollerId !== null) throw new BadRequestException("Thiết bị này đã được liên kết với vi điều khiển rồi");
        

        // B3 - gửi
        // iot/esp32/v1/D8BFC0800FA0/FROM_SV/command
        // {
        //     "command": "CREATE_DEVICE_REQUEST",
        //     "command_id": "CMD_01",
        //     "microcontroller_id": "D8BFC0800FA0",
        //     "gpio": 25,
        //     "device_type": "light",
        //     "device_name": "Đèn phòng khách",
        //     "send_time": "2026-12-12T07:05:00.000Z"
        // }
        const topic = `iot/${mcu.microcontrollerType.typeName.toLowerCase()}/v1/${mcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase()}/FROM_SV/command`;
        const messMQTT = {
            command: "CREATE_DEVICE_REQUEST",
            command_id: "CMD_001",
            microcontroller_id: mcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase(),
            gpio: dto.gpio,
            device_type: device.deviceType.typeName.toLowerCase(),
            device_name: device.deviceName ?? device.deviceType.typeName,
            send_time: new Date().toISOString(),
        };

        await this.prismaService.device.update({
            where: {id: dto.deviceId},
            data: {
                bindingStatus: BindingStatus.pending,
                pendingCommandId: `[${mcuId}-${dto.gpio}]`,
                gpio: null,
                microcontrollerId: null,
            }
        })
        await this.mqttPublisherService.CustomPublish(topic, messMQTT);

        // cập nhật bindingStatus
        // bindingStatus    BindingStatus @default(unbind)
        // pendingCommandId string? ví dụ [291823-12] <=> [mcuId-gpio]
        

        return {
            message: "Đã gửi yêu cầu liên kết thiết bị",
            command_id: messMQTT.command_id,
        };
    }

    // 2. xóa liên kết thiết bị trên vi điều khiển
    //'microcontroller/:id/bind/device' 
    async deleteDevice(userId: number, mcuId: number, dto: BindDeviceDto)
    {
        // quy trình
        // B1. kiểm tra quyền sở hữu, user-mcu, user-device
        // B2. xóa trên database luôn rồi gửi tới device (xóa cả schedule cho đỡ rắc rối)
        // => đây gọi là ưu tiên trên server, vì nếu giả sử mcu đó hỏng, ko response lại thì
        // có mà thiết bị vĩnh viên không được đổi sang mcu khác
        // B3. gửi message tới mqtt

        // B1.
        const device = await this.prismaService.device.findUnique({
            where: { id: dto.deviceId, userId: userId,},
            include: {deviceType: true},
        });
        if(!device) throw new NotFoundException("Không tìm thấy thiết bị này");

        if(device.gpio == null && device.microcontrollerId == null) return { message: "Thiết bị này vốn dĩ chưa được liên kết" };

        const mcu = await this.prismaService.microcontroller.findUnique({
            where: {id: mcuId, userId: userId},
            include: {microcontrollerType: true},
        });
        if(!mcu) throw new NotFoundException("Không tìm thấy vi điều khiển này");
        if(device.microcontrollerId !== mcuId) throw new BadRequestException("Thiết bị không thuộc vi điều khiển này");

        // b2
        if(device.gpio == null) throw new BadRequestException("Thiết bị chưa được gán GPIO");

        await this.prismaService.$transaction(async (ts) => {
            await ts.device.update({
                where: {id: dto.deviceId},
                data: {
                    microcontrollerId: null,
                    gpio: null,
                    bindingStatus: BindingStatus.unbind,
                    pendingCommandId: null,
                }
            });
            // xóa lịch
            await ts.schedule.deleteMany({where: {deviceId: device.id}});
        });
        

        // B3 - gửi
        // iot/esp32/v1/D8BFC0800FA0/FROM_SV/command
        // {
        //     "command": "DELETE_DEVICE_REQUEST",
        //     "command_id": "CMD_02,
        //     "microcontroller_id": "D8BFC0800FA0",
        //     "gpio": 25,
        //     "device_type": "light",
        //     "device_name": "Đèn phòng khách",
        //     "send_time": "2026-12-12T07:05:00.000Z"
        // }
        const topic = `iot/${mcu.microcontrollerType.typeName.toLowerCase()}/v1/${mcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase()}/FROM_SV/command`;
        const messMQTT = {
            command: "DELETE_DEVICE_REQUEST",
            command_id: "CMD_02",
            microcontroller_id: mcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase(),
            gpio: device.gpio,
            device_type: device.deviceType.typeName.toLowerCase(),
            device_name: device.deviceName ?? device.deviceType.typeName,
            send_time: new Date().toISOString(),
        };

        try
        {
            await this.mqttPublisherService.CustomPublish(topic, messMQTT);
            return {message: "Đã xóa liên kết và gửi yêu cầu tới MCU"};
        }
        catch(error)
        {
            return {message: "Đã xóa liên kết trên Server nhưng chưa đồng bộ được với MCU"};
        }
    }

    // 3. api yêu cầu đồng bộ toàn bộ chân gpio của từng device của vi điều khiển x
    // 'sync/microcontroller/:id/device'
    async excuteSync(userId: number, mcuId: number)
    {
        // ưu tiên thông tin trên server
        // B1 - kiểm tra quyền sở hữu
        // B2 - gửi message "REFRESH_DEVICE_REQUEST" tới esp32 để nó trả về thông tin tất cả các device hiện tại
        // B3 - ở luồng nhận (code bên khác) sẽ đối chiếu thông tin trên server
        //     + luồng đó: nếu trên mcu đang thiết liên kết thì server gọi message để tạo
        //     + luồng đó: nếu trên mcu đang thừa liên kết thì server gọi message để xóa
        //     + luồng đó: nếu khớp hết thì oke
        //      => luồng đó thông báo tình hình cho user biết
        const mcu = await this.prismaService.microcontroller.findUnique({
            where: {id: mcuId, userId: userId},
            include: {microcontrollerType: {select: {typeName: true}}}
        });
        if(!mcu) throw new ForbiddenException("Không có quyền truy cập");

        // Server gửi yêu cầu
        // Topic: iot/esp32/v1/D8BFC0800FA0/FROM_SV/command
        // {
        //     "command": "REFRESH_DEVICE_REQUEST",
        //     "command_id": "CMD_003",
        //     "microcontroller_id": "D8BFC0800FA0",
        //     "send_time": "2026-12-12T07:00:00Z"
        // }
        const topic = `iot/${mcu.microcontrollerType.typeName.toLowerCase()}/v1/${mcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase()}/FROM_SV/command`;
        const messMQTT = {
            command: "REFRESH_DEVICE_REQUEST",
            command_id: "CMD_03",
            microcontroller_id: mcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase(),
            send_time: new Date().toISOString(),
        };

        await this.mqttPublisherService.CustomPublish(topic, messMQTT);

        return {
            message: "Đã gửi yêu cầu đồng độ tới thiết bị",
            command_id: messMQTT.command_id,
        };
    }


    // 4. POST - /device/{id}/control
    async manualDeviceControl(userId: number, deviceId: number, dto: ControlDeviceDto)
    {
        // 1 kiểm tra quyền sở hữu user-device
        // 2 nếu device đang có lịch thì ko cho điều khiển (để tránh dối lịch của device) - yêu cầu xóa lịch trước,
        // còn kiểm tra action có được cho phép ko
        // 3 nếu chưa thì tạo message tới esp32 
        const device = await this.prismaService.device.findUnique({
            where: {id: deviceId, userId: userId},
            include: {
                schedule: true,
                microcontroller: {
                    include: {microcontrollerType: true}
                },
                deviceType: true
            }
        });
        if(!device) throw new ForbiddenException("Bạn không có quyền truy cập");

        if(device.schedule != null) throw new ConflictException("Hiện thiết bị này đang có lịch, do đó không thể thực hiện yêu cầu");

        // nếu ko có lịch thì kiểm tra tình trạng hiện tại trước khi gửi lệnh
        // ko có mcu, gpio => ko cho
        // đang pending => ko cho
        if(device.microcontroller == null) throw new BadRequestException("thiết bị chưa được liên kết với vi điều khiển nào");
        if(device.gpio == null) throw new BadRequestException("thiết bị chưa được liên kết với vi điều khiển nào");
        if(device.bindingStatus != BindingStatus.binded) throw new BadRequestException("Thiết bị chưa được liên kết với vi điều khiển hoặc đang tiến hành liên kết");

        // kiểm tra action được phép ko
        if(!device.deviceType.allowedStatuses.includes(dto.action.trim().toLowerCase())) throw new BadRequestException("Thiết bị chưa hỗ trợ hành động này");

        const topic = `iot/${device.microcontroller.microcontrollerType.typeName.toLowerCase()}/v1/${device.microcontroller.macAddress.trim().replace(/[:-]/g, "").toUpperCase()}/FROM_SV/command`;

        const messMQTT = {
                    command: "DEVICE_CONTROL_REQUEST",
                    command_id: "CMD_005",
                    microcontroller_id: device.microcontroller.macAddress.trim().replace(/[:-]/g, "").toUpperCase(),
                    gpio: device.gpio,
                    detail: {
                        action: dto.action.trim().toLowerCase(),
                        duration: null,
                        scheduled_delay: null,
                        scheduled_start_at: null,
                        scheduled_end_at: null,
                    },
                    send_time: new Date().toISOString(),
                }
        await this.mqttPublisherService.CustomPublish(topic, messMQTT);
        return {
            message: "Đã gửi yêu cầu điều khiển tới thiết bị",
            command_id: messMQTT.command_id,
        };
    }


}