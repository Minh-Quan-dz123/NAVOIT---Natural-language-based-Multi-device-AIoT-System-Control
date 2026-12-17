import { Injectable } from "@nestjs/common";
import { CreateDeviceResponseDto, DeleteDeviceResponseDto } from "./dto/create-deleteDeviceResponse.dto";
import { PrismaService } from "../../prisma/prisma.service";
import { BindingStatus } from "../../../generated/prisma/enums";
import { WebSocketGatewayCustom } from "../websocketGateway/websocketGateway.service";
import { RefreshDeviceResponseDto } from "./dto/refreshDeviceResponse.dto";
import { MqttPublisherService } from "../publisherManager/mqttPublisher.service";
import { DeviceControlResponseDto } from "./dto/deviceControlResponse.dto";
import { RefreshScheduleResponseDto } from "./dto/refreshScheduleResponse.dto";

@Injectable()
export class MqttSubcriberService
{
    constructor(
        private readonly wsService: WebSocketGatewayCustom,
        private readonly prismaService: PrismaService,
        private readonly mqttPublisher: MqttPublisherService,
    ){};
    // 1. mcu trả lời yêu cầu tạo liên kết thiết bị thành công hay ko từ server đã gửi trước đó 
    //  server gửi đi ở 10_sync_http
    //CREATE_DEVICE_RESPONSE
    // export class CreateDeviceResponseDto
    // {
    //     command!: string;
    //     command_id?: string;
    //     microcontroller_id!: string;
    //     gpio!: number;
    //     status!: string;
    //     message?: string;
    //     send_time?: string;
    // }
    async handleCreateDeviceResponse(payload: CreateDeviceResponseDto , mcuTypeId: number)
    {
        // ở luồng tạo liên kết thiết bị này thì server chỉ lưu vào database khi nhận được message này
        // B1. kiểm tra microcontroller_id và mcuType có tồn tại ko
        // B2. lấy device nào mà đang bindingStatus là pending và có mcuId và gpio trong message
        // thì tiếp tục 
        //  + nếu ko tồn tại device này thì return
        //  + nếu có, thì check status, nếu là thành công thì cập nhật device
        //  + nếu status thất bại thì đổi device về unbind
        payload.microcontroller_id = payload.microcontroller_id.replace(/:/g, '').toUpperCase();
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    macAddress: payload.microcontroller_id,
                    microcontrollerTypeId: mcuTypeId,
                }
            }
        })
        if(!checkMcu) return;
        
        // B2. lấy device nào mà đang bindingStatus là pending và có mcuId và gpio trong message
        // thì tiếp tục 
        //  + nếu ko tồn tại device này thì return
        //  + nếu có, thì check status, nếu là thành công thì cập nhật device
        //  + nếu status thất bại thì đổi device về unbind
        const device = await this.prismaService.device.findUnique({
            where: {pendingCommandId: `[${checkMcu.id}-${payload.gpio}]`}
        })
        if(!device || device.bindingStatus !== BindingStatus.pending) return;
        
        if(payload.status == "success") 
        {
            // cập nhật database
            try
            {
                await this.prismaService.device.update({
                    where: {
                        id: device.id,
                        pendingCommandId: `[${checkMcu.id}-${payload.gpio}]`,
                    },
                    data: {
                        gpio: payload.gpio,
                        microcontrollerId: checkMcu.id,
                        pendingCommandId: null,
                        bindingStatus: BindingStatus.binded
                    },
                    include: {
                        microcontroller: true,
                        deviceType: true,
                    }
                })

                //gửi thông báo thành công qua websocket
                this.wsService.sendToUser(device.userId, "CREATE_DEVICE_RESPONSE", {
                    deviceId: device.id,
                    deviceName: device.deviceName,
                    microcontrollerId: checkMcu.id,
                    gpio: payload.gpio,
                    bindingStatus: BindingStatus.binded,
                    status: "success",
                    message: "Liên kết thiết bị thành công"
                });

            }
            catch (error)
            {
                console.error("Lỗi xử lý liên kết thiết bị:", error);
            }
            
            return;
        }

        // thất bại
        if(payload.status !== "error") return;

        try
        {
            await this.prismaService.device.update({
                where: {
                    id: device.id,
                    pendingCommandId: `[${checkMcu.id}-${payload.gpio}]`,
                },
                data: {
                    gpio: null,
                    microcontrollerId: null,
                    pendingCommandId: null,
                    bindingStatus: BindingStatus.unbind
                },
                include: {
                    deviceType: true,
                }
            })

            //gửi thông báo thất bại qua websocket
            this.wsService.sendToUser(device.userId, "CREATE_DEVICE_RESPONSE", {
                deviceId: device.id,
                deviceName: device.deviceName,
                microcontrollerId: checkMcu.id,
                gpio: payload.gpio,
                bindingStatus: BindingStatus.unbind,
                status: "error",
                message: payload.message || "Liên kết thiết bị thất bại"
            });
        }
        catch (error)
        {
            console.error("Lỗi xử lý liên kết thiết bị:", error);
        }
        
        return;

    }
         
    
    // 2. tương tự như create luôn, chỉ khác command
    // export class CreateDeviceResponseDto
    // {
    //     command!: string;
    //     command_id?: string;
    //     microcontroller_id!: string;
    //     gpio!: number;
    //     status!: string;
    //     message?: string;
    //     send_time?: string;
    // }
    async handleDeleteDeviceResponse(payload: DeleteDeviceResponseDto, mcuTypeId: number)
    {
        // với luồng này, trước đó server đã xóa liên kết device - mcu trên database rồi, luồng này chỉ thông báo cho client thôi

        // kiểm tra thông tin cái
        payload.microcontroller_id = payload.microcontroller_id.replace(/:/g, '').toUpperCase();
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    macAddress: payload.microcontroller_id,
                    microcontrollerTypeId: mcuTypeId,
                }
            },
            include: {microcontrollerType: true}
        })
        if(!checkMcu) return;
        if(checkMcu.userId == null) return;

        // oke rồi thì gửi thông báo
        if(payload.status == "success")
        {
            this.wsService.sendToUser(checkMcu.userId, "DELETE_DEVICE_RESPONSE", {
                microcontrollerId: checkMcu.id,
                gpio: payload.gpio,
                status: "success",
                message: `Liên kết tại chân GPIO ${payload.gpio} của vi điều khiển ${checkMcu.microcontrollerType.typeName} có id là ${checkMcu.id} đã được xóa`,
            });
            return;
        }

        if(payload.status != "error") return;
        this.wsService.sendToUser(checkMcu.userId, "DELETE_DEVICE_RESPONSE", {
            microcontrollerId: checkMcu.id,
            gpio: payload.gpio,
            status: "error",
            message: `Có lỗi xóa liên kết tại chân GPIP ${payload.gpio} của vi điều khiển ${checkMcu.microcontrollerType.typeName} có 
            id là ${checkMcu.id}`,
        });
        return;
        
    }

    // 3 REFRESH_DEVICE_RESPONSE
    // ở luồng nhận này sẽ đối chiếu thông tin từ MCU gửi so với trên database
    //     + nếu trên mcu đang thiết liên kết thì server gọi message để tạo
    //     + nếu trên mcu đang thừa liên kết thì server gọi message để xóa
    //     + nếu khớp hết thì oke
    //      => luồng đó thông báo tình hình cho user biết
    // {
    //     "command": "REFRESH_DEVICE_RESPONSE",
    //     "command_id": "CMD_003",
    //     "microcontroller_id": "D8:BF:C0:80:0F:A0",
    //     "status": "success",
    //     "message": "Device list refreshed successfully",
    //     "gpios": [25, 26, 27],
    //     "device_types": ["light", "fan", "light"],
    //     "device_names": ["Đèn phòng khách", "Quạt phòng ngủ", "Đèn nhà bếp"],
    //     "device_status": ["on", "off", "on"],
    //     "device_count": 3,
    //     "send_time": "2026-12-12T13:46:00Z"
    // }
    async handleRefreshDeviceResponse(payload: RefreshDeviceResponseDto, mcuTypeId: number)
    {
        // B1. kiểm tra thông tin
        // B2. kiểm tra các chân gpio có phải số ko
        // B3. từ mcuId này lấy ra list device trên database. Sau đó
        //   B3.1. duyệt gpios[], nếu gpio nào ko ở trong device của mcu này thì => mcu thừa => gọi hàm xóa
        //   B3.2. lại duyệt gpios của list device đó, nếu gpios nào ko có trong gpios[] => mcu thiếu => gọi hàm tạo
        // B4 gửi lại thông báo cho ws

        // B1. kiểm tra thông tin cái
        payload.microcontroller_id = payload.microcontroller_id.replace(/:/g, '').toUpperCase();
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    macAddress: payload.microcontroller_id,
                    microcontrollerTypeId: mcuTypeId,
                }
            },
            include: {microcontrollerType: true}
        })
        if(!checkMcu) return;
        if(checkMcu.userId == null) return;

        if(payload.status !== "success") return;

        // B2. kiểm tra các chân gpio có phải số ko
        if(!Array.isArray(payload.gpios) || !payload.gpios.every(gpio => Number.isInteger(gpio) && gpio >= 0)) return;

        // Kiểm tra GPIO trùng lặp
        if(new Set(payload.gpios).size !== payload.gpios.length) return;

        // Kiểm tra device_types có phải mảng các chuỗi không rỗng không
        if(!Array.isArray(payload.device_types) || !payload.device_types.every(type => typeof type === "string" && type.trim() !== "")) return;

        // Kiểm tra device_names có phải mảng các chuỗi không rỗng không
        if(!Array.isArray(payload.device_names) || !payload.device_names.every(name => typeof name === "string" && name.trim() !== "")) return;

        // Kiểm tra số lượng phần tử của các mảng có bằng nhau không
        if(payload.gpios.length !== payload.device_types.length || payload.gpios.length !== payload.device_names.length) return;

        // B3. từ mcuId này lấy ra list device trên database. Sau đó
        //   B3.1. duyệt gpios[] (ở payload), nếu gpio nào ko ở trong device của mcu này thì => mcu thừa => gọi hàm xóa
        //   B3.2. lại duyệt gpios của list device đó, nếu gpios nào ko có trong gpios[] => mcu thiếu => gọi hàm tạo
        // B4 gửi lại thông báo cho ws 
        const devices = await this.prismaService.device.findMany({
            where: {
                microcontrollerId: checkMcu.id,
            },
            include: {deviceType: true}
        })
        const realGpios = devices.map(dv => dv.gpio);

        // B3.1.
        for(let i = 0; i<payload.gpios.length; i++)
        {
            // nếu realGpios ko chứa gpio[i] => mcu thừa (có thể do device khác)=> gọi hàm xóa
            if(!realGpios.includes(payload.gpios[i]))
            {
                const topic = `iot/${checkMcu.microcontrollerType.typeName.toLowerCase()}/v1/${checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase()}/FROM_SV/command`;
                const messMQTT = {
                    command: "DELETE_DEVICE_REQUEST",
                    command_id: "CMD_02",
                    microcontroller_id: checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase(),
                    gpio: payload.gpios[i],
                    device_type: payload.device_types[i],
                    device_name: payload.device_names[i],
                    send_time: new Date().toISOString(),
                };

                await this.mqttPublisher.CustomPublish(topic, messMQTT);
            }

        }

        //   B3.2. lại duyệt gpios của list device đó, nếu gpios nào ko có trong gpios[] => mcu thiếu => gọi hàm tạo
        for(let i = 0; i<realGpios.length; i++)
        {
            // nếu payload.gpios[] ở payload ko chứa => MCU thiếu => tạo
            const gpio = realGpios[i];
            if(gpio !== null && !payload.gpios.includes(gpio))
            {
                const topic = `iot/${checkMcu.microcontrollerType.typeName.toLowerCase()}/v1/${checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase()}/FROM_SV/command`;

                const messMQTT = {
                    command: "CREATE_DEVICE_REQUEST",
                    command_id: "CMD_01",
                    microcontroller_id: checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase(),
                    gpio: gpio,
                    device_type: devices[i].deviceType.typeName,
                    device_name: devices[i].deviceName,
                    send_time: new Date().toISOString(),
                };

                await this.mqttPublisher.CustomPublish(topic, messMQTT);
            }
        }

        // B4. gửi thông báo qua WebSocket
        this.wsService.sendToUser(checkMcu.userId, "REFRESH_DEVICE_RESPONSE", {
            microcontrollerId: checkMcu.id,
            status: "success",
            message: `Đã kiểm tra và gửi yêu cầu đồng bộ thiết bị cho vi điều khiển ${checkMcu.microcontrollerType.typeName} có id là ${checkMcu.id}`,
        });
        return;
    }

    // 4. device controller - được ESP32 gửi về Server để xác nhận kết quả xử lý yêu 
    // cầu điều khiển thiết bị hoặc lịch hoạt động sau khi nhận
    //"DEVICE_CONTROL_RESPONSE"
    // export class DeviceControlResponseDto
    // {
    //     command!: string;
    //     command_id?: string;
    //     microcontroller_id!: string;
    //     gpio!: number;
    //     status!: string;
    //     message?: string;
    //     send_time?: string;
    // }
    async handleDeviceControlResponse(payload: DeviceControlResponseDto, mcuTypeId: number)
    {
        // kiểu tra sở hữu tí rồi gửi tới websocket là được (dù status có thành công hay thất bại)
        payload.microcontroller_id = payload.microcontroller_id.replace(/:/g, '').toUpperCase();
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    macAddress: payload.microcontroller_id,
                    microcontrollerTypeId: mcuTypeId,
                }
            },
            include: {microcontrollerType: true}
        })
        if(!checkMcu) return;
        if(checkMcu.userId == null) return;

        // Gửi kết quả tiếp nhận lệnh điều khiển qua WebSocket
        this.wsService.sendToUser(checkMcu.userId, "DEVICE_CONTROL_RESPONSE", {
            microcontrollerId: checkMcu.id,
            gpio: payload.gpio,
            status: payload.status,
            message: `Vi điều khiển đã tiếp nhận câu lệnh, kết quả xử lý là ${payload.status}`,
        });
        return;
    }
    

    // 5. REFRESH_SCHEDULE_RESPONSE - trước đó server gửi message yêu cầu esp32 gửi lịch hiện
    // của nó cho server, esp32 trả lời
    // export class ScheduleSnapshotDto
    // {
    //     gpio!: number;
    //     active!: boolean;    // có đang hoạt động ko
    //     phase!: number;     // ss 
    //     start_at!: number;
    //     end_at!: number;
    //     start_status!: string | null;
    //     end_status!: string | null;
    // }
    // export class RefreshScheduleResponseDto
    // {
    //     command!: string;
    //     command_id?: string;
    //     microcontroller_id!: string;
    //     status!: string;
    //     message?: string;
    //     send_time?: string;

    //     time_valid!: boolean;  // đã đồng bộ thời gian chưa
    //     current_time!: number; 
    //     schedules!: ScheduleSnapshotDto[];
    // }
    async handleRefreshScheduleResponse(payload: RefreshScheduleResponseDto, mcuTypeId: number)
    {
        // kiểu tra sở hữu tí rồi gửi tới websocket là được (dù status có thành công hay thất bại)
        payload.microcontroller_id = payload.microcontroller_id.replace(/:/g, '').toUpperCase();
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {
                microcontrollerTypeId_macAddress: {
                    macAddress: payload.microcontroller_id,
                    microcontrollerTypeId: mcuTypeId,
                }
            },
            include: {microcontrollerType: true}
        })
        if(!checkMcu) return;
        if(checkMcu.userId == null) return;

        // kiểm tra 1 vài thứ
        if(payload.status !== "success" || payload.time_valid !== true) return;

        // Kiểm tra schedules có hợp lệ không
        if(!Array.isArray(payload.schedules) || !payload.schedules.every(sm => sm != null && Number.isInteger(sm.gpio) && sm.gpio >= 0 && typeof sm.active === "boolean")) return;

        // Kiểm tra GPIO trùng lặp
        if(new Set(payload.schedules.map(sm => sm.gpio)).size !== payload.schedules.length) return;

        

        // nhiệm vụ: đồng bộ vs lịch trên server
        // từ mcuId => lấy ra list lịch của devices chứa mcuId đó gọi là schedulesServer
        // tiến hành đồng bộ lịch như sau, do đặc thù refresh lịch khác refresh chân gpio
        // lịch trễ coi như hỏng, do đó server và vi điều khiển chỉ giữ những lịch mà 2 bên giống nhau
        // lấy giao của schedulesServer với scheduleMcu là được
        // để đơn giản thì ko cần check start_status,.. sau này mở rộng hệ thống hơn thì check
        // với các lịch ở vi điều khiển  có active!: boolean; là false tức ko hoạt động thì cũng cần xóa bên server (vi điều khiển thì ko cần xóa vì nó tự xóa r)


        // Chỉ lấy GPIO của những lịch đang hoạt động
        const schedulesMcu = payload.schedules.filter(sm => sm.active === true).map(sm => sm.gpio);
        
        // nếu server có, mcu ko có => xóa trên server <=> xóa các schedule mà gpio của device
        // của nó ko nằm trong schedulesMcu
        await this.prismaService.schedule.deleteMany({
            where: {
                device: {
                    microcontrollerId: checkMcu.id,
                    gpio: {notIn: schedulesMcu}
                },
            }
        })

        // tiếp tục lấy ra lịch trên server rồi xóa lịch thừa ở mcu
        const schedulesServer = await this.prismaService.schedule.findMany({
            where: {
                device: {microcontrollerId: checkMcu.id}
            },
            select: {device: {select: {gpio: true}}}
        })
        const gpioScheduleServer = schedulesServer.map(ss => ss.device.gpio).filter(gpio => gpio !== null);
        
        for(let i = 0; i<schedulesMcu.length; i++)
        {
            // ko chứa thì xóa thằng thừa
            if(!gpioScheduleServer.includes(schedulesMcu[i]))
            {
                // gọi hàm xóa lịch tới MQTT
                const topic = `iot/${checkMcu.microcontrollerType.typeName.toLowerCase()}/v1/${checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase()}/FROM_SV/command`;

                const messMQTT = {
                    command: "DEVICE_CONTROL_REQUEST",
                    command_id: "CMD_04",
                    microcontroller_id: checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase(),
                    gpio: schedulesMcu[i],
                    detail: {action: "cancel_schedule"},
                    send_time: new Date().toISOString(),
                };

                await this.mqttPublisher.CustomPublish(topic, messMQTT);
            }
        }

        // thông báo ws
        this.wsService.sendToUser(checkMcu.userId, "REFRESH_SCHEDULE_RESPONSE", {
            microcontrollerId: checkMcu.id,
            status: "success",
            message: `Đã kiểm tra và gửi yêu cầu đồng bộ lịch cho vi điều khiển ${checkMcu.microcontrollerType.typeName} có id là ${checkMcu.id}`,
        });

    }

    // ------------------------------- xử lý config ---------------------------
    //  // 1.vi điều kiển chủ động gọi tới server để lấy thông tin thời gian hiện tại
        // {
        //     "command": "REFRESH_TIME_REQUEST",
        //     "command_id": "00011",
        //     "microcontroller_id": "D8:BF:C0:80:0F:A0"
        // }
    // server gửi thông tin thời gian cho MCU
    async handleRefreshTimeRequest(mcuId: number, mcuTypeId: number)
    {
        // kiểm tra thông tin mcu
        const checkMcu = await this.prismaService.microcontroller.findFirst({
            where: {
                id: mcuId,
                microcontrollerTypeId: mcuTypeId,
            },
            include: {microcontrollerType: true}
        })
        if(!checkMcu) return;

        // gửi message cho MQTT Broker
        const mac = checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase();
        const topic = `iot/${checkMcu.microcontrollerType.typeName.toLowerCase()}/v1/${mac}/FROM_SV/configuration`;

        const messMQTT = {
            command: "REFRESH_TIME_RESPONSE",
            command_id: "00011",
            microcontroller_id: mac,
            current_time: Math.floor(Date.now() / 1000),
        };

        // B3. Gửi thời gian hiện tại cho MCU
        await this.mqttPublisher.CustomPublish(topic, messMQTT);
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
    async handleRefreshTimeAck(mcuId: number, status: string)
    {
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {id: mcuId},
            include: {microcontrollerType: true}
        })

        if(!checkMcu) return;
        if(checkMcu.userId == null) return;
        if(status !== "success" && status !== "error") return;

        // gửi thông báo qua ws
        this.wsService.sendToUser(checkMcu.userId, "REFRESH_TIME_ACK", {
            microcontrollerId: checkMcu.id,
            status: status,
            message: `Đồng bộ thời gian ${status === "success" ? "thành công" : "thất bại"} cho vi điều khiển ${checkMcu.microcontrollerType.typeName} có id là ${checkMcu.id}`,
        });
    }


    // 3. Khi ESP32 khởi động lại, yêu cầu Server khôi phục thông tin thiết bị và lịch hoạt động đã lưu trong Database.
    // {
    //     "command": "RESTORE_STATE_REQUEST",
    //     "command_id": "RESTORE_001",
    //     "microcontroller_id": "D8BFC0800FA0"
    // }
    async handleRestoreStateRequest(mcuId: number, mcuTypeId: number, commandId: string)
    {
        // thủ tục ban đầu
        const checkMcu = await this.prismaService.microcontroller.findUnique({
            where: {id: mcuId},
            include: {microcontrollerType: true}
        })

        if(!checkMcu) return;
        if(checkMcu.userId == null) return;
        
        // quy trình
        // 1. lấy các device trên mcu này (database) rồi gửi message tạo lần lượt từng liên kết
        // 2. kiểm tra lịch, xóa hết lịch trên database ứng với các device đó
        // 3. gửi thời gian
        
        const devices = await this.prismaService.device.findMany({
            where: {microcontrollerId: mcuId},
            include: {deviceType: true}
        });
    
        
        const topic = `iot/${checkMcu.microcontrollerType.typeName.toLowerCase()}/v1/${checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase()}/FROM_SV/command`;

        for(let i = 0; i<devices.length; i++)
        {
            const gpio = devices[i].gpio;
            if(gpio == null) // có mcuId mà lại ko có gpio => ko khớp thông tin, chỉnh lại
            {
                await this.prismaService.device.update({
                    where: {id: devices[i].id},
                    data: { 
                        microcontrollerId: null,
                        gpio: null,
                        bindingStatus: BindingStatus.unbind,
                        pendingCommandId: null,
                    },
                });
                continue;
            }
            const messMQTT = {
                command: "CREATE_DEVICE_REQUEST",
                command_id: "CMD_01",
                microcontroller_id: checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase(),
                gpio: gpio,
                device_type: devices[i].deviceType.typeName,
                device_name: devices[i].deviceName,
                send_time: new Date().toISOString(),
            };

            await this.mqttPublisher.CustomPublish(topic, messMQTT);
        }

        // cứ xong device rồi đến schedule, do nếu tồn tại schedule thì nếu tạo lịch thì 
        // 1 lịch có thể bị chạy nhiều lần, do đó đơn giản là xóa lịch hiện tại trên database
        const schedules = await this.prismaService.schedule.findMany({
            where: {
                deviceId: {in: devices.map(dv => dv.id)},
            },
            include: {
                device: {
                    include: {
                        deviceType: true,
                        microcontroller: {
                            include: {microcontrollerType: true}
                        }
                    }
                }
            }
        });

        const message = `Danh sách ${schedules.length} lịch bị xóa:\n` + schedules.map((s, i) =>
            `${i + 1}. Device ID: ${s.device.id}, tên: ${s.device.deviceName}, loại: ${s.device.deviceType.typeName}, GPIO: ${s.device.gpio}, MCU: ${s.device.microcontroller?.microcontrollerType.typeName}`
        ).join("\n");
        // ví dụ: 
        // Danh sách 2 lịch bị xóa:
        // 1. Device ID: 12, tên: Đèn phòng khách, loại: light, GPIO: 25, MCU: ESP32
        // 2. Device ID: 15, tên: Quạt phòng ngủ, loại: fan, GPIO: 26, MCU: ESP32

        await this.prismaService.schedule.deleteMany({
            where: {
                id: {in: schedules.map(s => s.id)}
            }
        });

        // gửi thông báo qua ws
        this.wsService.sendToUser(checkMcu.userId, "RESTORE_STATE_REQUEST", {
            microcontrollerId: checkMcu.id,
            message: message,
        });

        const mac = checkMcu.macAddress.trim().replace(/[:-]/g, "").toUpperCase();

        const configurationTopic = `iot/${checkMcu.microcontrollerType.typeName.toLowerCase()}/v1/${mac}/FROM_SV/configuration`;

        const messMQTT = {
            command: "RESTORE_STATE_RESPONSE",
            command_id: commandId,
            microcontroller_id: mac,
            status: "success",
            message: "Đã gửi các yêu cầu khôi phục thiết bị",
        };

        await this.mqttPublisher.CustomPublish(configurationTopic, messMQTT);
        return;
    }
}