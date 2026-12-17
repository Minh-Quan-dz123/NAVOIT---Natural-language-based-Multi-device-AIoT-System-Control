import { BadRequestException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Injectable } from "@nestjs/common";
import { PostNaturalCommand } from "./dto/nlp.dto";
import { NlpClientService } from "../../internalApi/nlpClient.service";
import { normalizeSchedule } from "../../utils/normalizeSchedule/normalizeSchedule.utils";
import { MqttPublisherService } from "../../mqtt-websocketApi/publisherManager/mqttPublisher.service";
import { BindingStatus } from "../../../generated/prisma/enums";

@Injectable()
export class NlpService
{
    constructor(
        private readonly prismaService: PrismaService,
        private readonly  nlpClientService: NlpClientService,
        private readonly mqttPublisherService: MqttPublisherService
    ){}
    
    async excuteNlp(userId: number, dto: PostNaturalCommand)
    {
        


        // B1 call api để lấy ra result gồm tags, intent, schedules
        const result = await this.nlpClientService.parseCommand(dto.naturalCommand);
        // result = 
        // {
        //     "intent": "TURN_ON", 
        //     "tags": ["đèn", "phòng khách"],
        //     "schedule": {
    //            delay: string|null;
    //            duration: string|null;
    //            scheduleStartAt: string|null;
    //            scheduleEndAt: string|null;
        //     }
        // }
        // B2. phân loại intent, mỗi intent sẽ có luồng riêng
        //   + 2.1. ON/TURN_ON, OFF/TURN_OFF - thì cần lấy tags, schedule để xử lý - Luồng 1
        //   + 2.2. CANCEL_SCHEDULE - chỉ cần lấy tags, ko cần schedule - Luồng 2 (chỉ hủy lịch thôi)
        //   + 2.3. QUERY_STATUS   - chỉ cần lấy tags, ko cần schedule - Luồng 3
        //   + 2.4. NO_ACTION, UNKNOWN - ko làm gì, trả về cho client

        if(!result) throw new BadRequestException("Đã liệu không hợp lệ");
        if(!result.intent ||  (typeof result.intent != "string")) // tag, schedule có thể null
        { throw new BadRequestException("Dữ liệu không hợp lệ")};

        // nếu có start at và end at thì phải nói rõ giờ
        if(result.schedule != null)
        {
            if(result.schedule.scheduleEndAt != null && !result.schedule.scheduleEndAt.normalize("NFC").includes("giờ".normalize("NFC")))
            { throw new BadRequestException("Nếu đặt hẹn giờ có thời điểm thì bắt buộc phải có giờ")};

            if(result.schedule.scheduleStartAt != null && !result.schedule.scheduleStartAt.normalize("NFC").includes("giờ".normalize("NFC")))
            { throw new BadRequestException("Nếu đặt hẹn giờ có thời điểm thì bắt buộc phải có giờ")};

        }
        

        const command21 = ['TURN_ON', 'TURN_OFF'];
        const command22 = ['CANCEL_SCHEDULE'];
        const command23 = ['QUERY_STATUS'];
        const command24 = ['NO_ACTION', 'UNKNOWN'];
        const intent = result.intent.toUpperCase();
        const tags = result.tags;
        const schedule = result.schedule;

        // 2.1 - TURN_ON, TURN_OFF
        if(command21.includes(intent))
        {
            // luồng 
            // 1. lấy ra device.
            // 2. trích xuất lịch dưới dạng đã chuẩn hóa rồi lưu lịch luôn trên db (ko cần đợi MQTT vì thiết kế là vậy với lịch)
            // 3. tạo command và gửi tới MQTT
            // 4. rồi trả về cho FE luôn, FE tự đợi (10 giây để đợi thông báo X) thông báo tới, 
            // server ko quản lý trạng thái device và lịch trong luồng này (FE -> Server -> MQTT Broker)
            // với chuyện lưu lịch thì dùng luồng sau : MQTT Broker -> Server (lưu lịch) -> FE (websocket))
            // Request – DEVICE_CONTROL_REQUEST:
            // {
            //     "command": "DEVICE_CONTROL_REQUEST",
            //     "command_id": "CMD_004",
            //     "microcontroller_id": "D8BFC0800FA0",
            //     "gpio": 25,
            //     "detail": {
            //         "action": "on",
            //         "duration": 1800,
            //         "scheduled_delay": 600,
            //         "scheduled_start_at": null,
            //         "scheduled_end_at": null
            //     },
            //     "send_time": "2026-12-04T01:00:00Z"
            // }
                
            if(!tags) throw new BadRequestException("Dữ liệu không hợp lệ");
            
            // 1. chạy thuật toán lấy ra device 
            const devices = await this.tagGroupBasedDeviceMatching(intent, userId, tags); // rỗng thì cũng trả về
            if(devices.length == 0) throw new BadRequestException("Không xác định được thiết bị");
            

            // 2. trích xuất lịch dưới dạng chuẩn hóa, vì lịch thật ra vẫn là từ ngữ tự nhiên
            const normalizatedSchedule : {
                duration?: number | null;
                scheduled_delay?: number | null;
                scheduled_start_at?: number | null;
                scheduled_end_at?: number | null;
            } = {
                duration: null,
                scheduled_delay: null,
                scheduled_start_at: null,
                scheduled_end_at: null
            };

            let hasSchedule = false;
            if(schedule && (schedule.delay != null || schedule.duration != null || schedule.scheduleEndAt != null || schedule.scheduleStartAt != null)) // nếu có lịch
            {
                
                // ở dạng object
                const delay = (schedule.delay == null || schedule.delay.trim() == "")? null: normalizeSchedule(schedule.delay);
                const duration = (schedule.duration == null || schedule.duration.trim() == "")? null: normalizeSchedule(schedule.duration);
                const startAt = (schedule.scheduleStartAt == null || schedule.scheduleStartAt.trim() == "")? null: normalizeSchedule(schedule.scheduleStartAt);
                const endAt = (schedule.scheduleEndAt == null || schedule.scheduleEndAt.trim() == "")? null: normalizeSchedule(schedule.scheduleEndAt);

                // nếu cả 4 cùng null thì lỗi (chỉ cần 1 trong 4 cái ko null là được)
                if ((endAt == null) && (startAt == null) && (delay == null) && (duration == null))
                { // vẫn chấp nhận logic này vì có schedule nhưng phân tích thời gian lại lỗi thì đúng là lỗi
                    throw new BadRequestException("Không xác định được thời gian");
                }

                // chuyển về số hoặc null
                if(delay != null)
                {
                    normalizatedSchedule.scheduled_delay = (delay.hour)*3600 + (delay.minute)*60 + delay.second;
                    if(normalizatedSchedule.scheduled_delay <= 0) throw new BadRequestException("Giá trị delay không hợp lệ");
                    hasSchedule = true;
                }
                if(duration != null)
                {
                    normalizatedSchedule.duration = (duration.hour)*3600 + (duration.minute)*60 + duration.second;
                    if(normalizatedSchedule.duration <= 0) throw new BadRequestException("Giá trị duration không hợp lệ");
                    hasSchedule = true;
                }
                if(startAt != null)
                {
                    if(startAt.hour > 23 || startAt.minute>59 || startAt.second>59) throw new BadRequestException("Giá trị thời gian không hợp lệ");
                    const now = new Date(); // lấy ra đối tượng tại điện cho thời gian local hiện tại (giờ việt nam)
                    // sau đó chỉnh
                    now.setHours(startAt.hour);
                    now.setMinutes(startAt.minute);
                    now.setSeconds(startAt.second);  
                    normalizatedSchedule.scheduled_start_at = Math.floor(now.getTime()/1000);
                    hasSchedule = true;
                }
                if(endAt != null)
                {
                    if(endAt .hour > 23 ||endAt .minute>59|| endAt .second>59) throw new BadRequestException("Giá trị thời gian không hợp lệ");
                    const now = new Date(); // lấy ra đối tượng tại điện cho thời gian local hiện tại (giờ việt nam)
                    // sau đó chỉnh
                    now.setHours(endAt.hour);
                    now.setMinutes(endAt.minute);
                    now.setSeconds(endAt.second);  
                    normalizatedSchedule.scheduled_end_at = Math.floor(now.getTime()/1000);
                    hasSchedule = true;
                } 
            }
            // cuối cùng là trích xuất lệnh rồi gọi hàm gửi đi
            // do có thể có nhiều device, mà vi điều khiển chưa hỗ trợ nhận nhiều gpio cùng lúc nên phải duyệt từ từ

            let action: string = "off";
            if(intent == "TURN_ON") action = "on";

            for(let i = 0; i<devices.length; i++)
            {

                const microcontroller = devices[i].microcontroller;
                if(microcontroller == null) continue;
                if(microcontroller.macAddress == null)  continue;

                if(devices[i].gpio == null) continue;

                const messMQTT = {
                    command: "DEVICE_CONTROL_REQUEST",
                    command_id: "CMD_004",
                    microcontroller_id: this.normalizeMac(microcontroller.macAddress),
                    gpio: devices[i].gpio,
                    detail: {
                        action: action,
                        duration: normalizatedSchedule.duration,
                        scheduled_delay: normalizatedSchedule.scheduled_delay,
                        scheduled_start_at: normalizatedSchedule.scheduled_start_at,
                        scheduled_end_at: normalizatedSchedule.scheduled_end_at,
                    },
                    send_time: new Date().toISOString(),
                }
                // call api tới hàm gửi cho MQTT Broker
                const mcuType = microcontroller.microcontrollerType.typeName.toLowerCase();
                const mac = this.normalizeMac(microcontroller.macAddress);

                const topic = `iot/${mcuType}/v1/${mac}/FROM_SV/command`;
                await this.mqttPublisherService.CustomPublish(topic, messMQTT);

                // lưu lịch vô database
                if(hasSchedule)
                {
                    const delay = normalizatedSchedule.scheduled_delay ?? null;
                    const duration = normalizatedSchedule.duration ?? null;
                    const startAt = normalizatedSchedule.scheduled_start_at ?? null;
                    const endAt = normalizatedSchedule.scheduled_end_at ?? null;

                    const now = Math.floor(new Date(messMQTT.send_time).getTime()/1000);

                    // Tính thời điểm lịch hết hạn
                    let expiresAt = now;

                    if(startAt !== null && endAt !== null)
                    {
                        expiresAt = Math.max(startAt, endAt);
                    }
                    else if(duration !== null)
                    {
                        expiresAt = (startAt ?? endAt ?? (now + (delay ?? 0))) + duration;
                    }
                    else if(startAt !== null || endAt !== null)
                    {
                        expiresAt = endAt ?? startAt ?? now;
                    }
                    else if(delay !== null)
                    {
                        expiresAt = now + delay;
                    }

                    const scheduleData = {
                        action: action,
                        delay: delay,
                        duration: duration,
                        scheduledStartAt: startAt !== null ? BigInt(startAt) : null,
                        scheduledEndAt: endAt !== null ? BigInt(endAt) : null,
                        expiresAt: BigInt(expiresAt),
                    };

                    // Nếu chưa có lịch thì tạo, nếu có rồi thì cập nhật
                    await this.prismaService.schedule.upsert({
                        where: {deviceId: devices[i].id},
                        create: {
                            deviceId: devices[i].id,
                            ...scheduleData,
                        },
                        update: scheduleData,
                    });
                }
                else
                {
                    // Điều khiển tức thời thì xóa lịch cũ nếu có (chấp nhận vậy)
                    await this.prismaService.schedule.deleteMany({
                        where: {deviceId: devices[i].id},
                    });
                }

            }
            return {message: "Đã phân tích câu lệnh thành công và gửi đi"}
        }


        // 2.2 - CANCEL_SCHEDULE - chỉ cần lấy tags, ko cần schedule - Luồng 2 (chỉ hủy lịch thôi)---------------
        if(command22.includes(intent))
        {
            if(!tags) throw new BadRequestException("Dữ liệu không hợp lệ");
            
            // 1. chạy thuật toán lấy ra device 
            const devices = await this.tagGroupBasedDeviceMatching(intent, userId, tags); // rỗng thì cũng trả về
            if(devices.length == 0) throw new BadRequestException("Không xác định được thiết bị được nhắc tới");

            const action = "cancel_schedule";
            for(let i = 0; i<devices.length; i++)
            {

                const microcontroller = devices[i].microcontroller;
                if(microcontroller == null) continue;
                if(microcontroller.macAddress == null)  continue;

                if(devices[i].gpio == null) continue;

                const messMQTT = {
                    command: "DEVICE_CONTROL_REQUEST",
                    command_id: "CMD_005",
                    microcontroller_id: this.normalizeMac(microcontroller.macAddress),
                    gpio: devices[i].gpio,
                    detail: {
                        action: action,
                        duration: null,
                        scheduled_delay: null,
                        scheduled_start_at: null,
                        scheduled_end_at: null,
                    },
                    send_time: new Date().toISOString(),
                }
                // call api tới hàm gửi cho MQTT Broker
                const mcuType = microcontroller.microcontrollerType.typeName.toLowerCase();

                const mac = this.normalizeMac(microcontroller.macAddress);
                const topic = `iot/${mcuType}/v1/${mac}/FROM_SV/command`;
                await this.mqttPublisherService.CustomPublish(topic, messMQTT);

                // cuối cùng là xóa lịch trong database
                await this.prismaService.schedule.deleteMany({
                    where: {deviceId: devices[i].id},
                });
            }
            return {message: "Đã gửi yêu cầu điều khiển tới các thiết bị"};
        }


        // 2.3. QUERY_STATUS thì chưa triển khai

        // 2.4. NO_ACTION, UNKNOWN - ko làm gì, trả về cho client
        return {
            message: "Đã nhận được lệnh nhưng không phát hiện có yêu cầu gì"
        };
    
    }
        

    // thuật toán, cho input là tagValues = [], và list devices = [device1, device2]..
    // mỗi devices[i] = taggroups[taggroup1, taggroup2,...], thỏa mãn điều kiên chính
    // + là mỗi taggroups thì có vài tags có giá trị nằm trong tagValues = []
    // + từ đây ta đã lấy ra được từng device kèm theo mỗi device là list taggroups ứng với device đó 
    // chứa các tagValue
    // giờ ta chỉ cần lấy ra device nào có số lượng taggroups lớn nhất là được (khỏi cần thuật toán phức tạp)

    // là các devices có count lớn nhất
    // chú ý - bất cứ điều khiển gì cũng ko được nếu device đang pending hoặc unbind
    async tagGroupBasedDeviceMatching(intent: string, userId: number, tagValues: string[])
    {
        if(tagValues.length === 0) return [];
        // B0 - lấy devices cần thiết
        const devices = await this.prismaService.device.findMany({
            where: {
                userId: userId,
                gpio: {not: null},
                bindingStatus: BindingStatus.binded,
                microcontrollerId: {not: null},
                // description: {not: null}, // ko có description vẫn có tag được, vì hệ thống cho tạo tag thủ công
                ...(intent === "CANCEL_SCHEDULE" ? {} : {
                    deviceType: {
                        allowedStatuses: {has: intent.replace("TURN_", "").toLowerCase()},                    },
                }),
                tagGroups: {
                    some : { 
                        tags: {
                            some: {
                                value: {in: tagValues}
                            }
                        }
                    }
                }
            },
            select: {
                id: true,
                deviceType: { select: {typeName: true}},
                deviceName: true,
                description: true,
                gpio: true,
                microcontroller: {
                    select: {
                        id: true,
                        macAddress: true,
                        microcontrollerType: {select : {typeName: true}},
                    }
                },
                tagGroups: { // lấy ra các giá trị tag trùng (trong 1 taggroup nên có thể lấy ra 2 từ đồng nghĩa mà đầu vào cũng có 2 từ đồng nghĩa)
                    where: {
                        tags: {some : {value: {in: tagValues}}}
                    },
                    select : {
                        id: true,
                        tags: {
                            where: { value: {in: tagValues}},
                            select: {value: true}
                        }
                    },
                },
                _count: {   // số tagGroup thỏa mãn
                    select: {
                        tagGroups: {
                            where: {
                                tags: {
                                    some : {
                                        value: {in: tagValues}
                                }}
                            }
                        }
                    }
                }
            }
        })
        if(devices.length === 0) return [];

        const maxCountTagGroup = Math.max(...(devices.map(device => device._count.tagGroups)));
        const devicesOutput = devices.filter(device => device._count.tagGroups === maxCountTagGroup);

        return devicesOutput;
        //[
        //     {
        //         "id": 1,
        //         "deviceType": {"typeName": "LED"},
        //         "deviceName": "Đèn số 1",
        //         "description": "Đèn phòng khách tầng 1",
        //         "microcontroller": {
        //             "id": 3,
        //             "microcontrollerType": { "typeName": "ESP32"}
        //          },
        //         "tagGroups": [
        //             {
        //                 "id": 10,
        //                 "tags": [ {"value": "đèn"}, {"value": "bóng điện"}]
        //             },
        //             {
        //                 "id": 11,
        //                 "tags": [{"value": "phòng khách"}]
        //             }
        //         ],
        //         "gpio": 12,
        //         "_count": {"tagGroups": 2}    
        //     }
        // ]

    }

    normalizeMac(Mac: string): string
    {
        return Mac.trim().replace(/[:-]/g, "").toUpperCase();
    }
}

// // 2 Microcontroller Type
// model MicrocontrollerType {
//   id       Int    @id @default(autoincrement())
//   typeName String @unique

//   // quan hệ
//   microcontrollers Microcontroller[]
// }

// // 3. Microcontroller
// model Microcontroller {
//   id         Int      @id @default(autoincrement())
//   macAddress String
//   createAt   DateTime @default(now())

//   devices Device[]

//   // khóa ngoại
//   userId Int?
//   user   User? @relation(fields: [userId], references: [id])

//   microcontrollerTypeId Int
//   microcontrollerType   MicrocontrollerType @relation(fields: [microcontrollerTypeId], references: [id])

//   // constraints
//   // 1 tất cả microcontroller thuộc 1 loại, ko được trùng macAddress (khác loại thì vẫn trùng được)
//   @@unique([microcontrollerTypeId, macAddress])
//   // 2. index hỗ trợ tìm kiếm nhanh
//   @@index([userId]) // từ userId lấy nhanh ra nhiều microcontroller của nó
//   @@index([microcontrollerTypeId]) // từ type id lấy nhanh ra nhiều microcontroller của nó
// }

// // 4. device type
// model DeviceType {
//   id              Int      @id @default(autoincrement())
//   typeName        String   @unique
//   allowedStatuses String[] @default([])

//   // quan hệ
//   devices Device[]
// }

// // 5. device // quan hệ với user, microcontroller, devicetype, taggroup, schedule
// model Device {
//   id          Int      @id @default(autoincrement())
//   gpio        Int?
//   description String?
//   deviceName  String?
//   createAt    DateTime @default(now())

//   // khóa ngoại
//   userId Int
//   user   User @relation(fields: [userId], references: [id])

//   microcontrollerId Int?
//   microcontroller   Microcontroller? @relation(fields: [microcontrollerId], references: [id])

//   deviceTypeId Int
//   deviceType   DeviceType @relation(fields: [deviceTypeId], references: [id])

//   // quan hệ
//   tagGroups TagGroup[]

//   schedule Schedule?

//   @@unique([microcontrollerId, gpio]) // 1 microcontroller + 1 gpio xác định 1 device duy nhất
//   //constraints
//   @@index([userId])
//   @@index([deviceTypeId])
// }
