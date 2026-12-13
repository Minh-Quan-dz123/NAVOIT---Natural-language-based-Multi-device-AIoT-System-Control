import { BadRequestException, ConflictException, ForbiddenException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateTag, PutDescription } from "./dto/tag.dto";
import { Prisma} from "../../../generated/prisma/client";
import { NlpClientService } from "../../internalApi/nlpClient.service";


@Injectable()
export class TagService
{
    constructor(
        private readonly prismaService: PrismaService,
        private readonly  nlpClientService: NlpClientService
    ){}

    // tagValue!:string;
    // groupTagId?: number;
    // deviceId!: number

    // 0. helper
    // 0.1. hàm gắn 1 taggroup - 1 device (dùng trong 1 transaction)
    async bindTaggroupDevice(tagggroupId: number, deviceId: number, tx: Prisma.TransactionClient)
    {
        return await tx.tagGroup.update({
            where: {id: tagggroupId},
            data: {
                devices: {
                    connect: {id: deviceId}
                }
            },
            include: { tags: true, devices: true},
        })
    }

    // 0.2 kiểm tra quyền userId - deviceId
    async checkUserOwnerDevice(userId: number, deviceId: number, ts: Prisma.TransactionClient = this.prismaService)
    {
        return await ts.device.findUnique({
            where: {id: deviceId, userId: userId},
        })
    }

    // 0.3. kiểm tra tồn tại chưa
    async isExistTag(userId: number, tagValue: string, ts: Prisma.TransactionClient = this.prismaService)
    {
        return await ts.tag.findUnique({
            where: {
                userId_value: {
                    userId: userId,
                    value: tagValue,
                }
            }
        })
    }


    // 1. Tạo 1 mô tả cho device và trích xuất Tags (sửa khác tạo mới vì logic lõi bên trong khác nhau)
    // PUT /tag/description
    // description!: string;
    // deviceId!: number;
    async createDescription(userId: number, dto: PutDescription)
    {
        // B0. kiểm tra quyền, deviceId của userId không
        // B1. nếu description của deviceId rỗng thì ms cho tạo
        // B2. call api tới NLPServer để nhận lại danh sách các tags (trích xuất Tags)
        // B3. kiểm tra Tag[i] đã tồn tại chưa, 
        // + a, nếu rồi thì tức là user đang muốn liên kết taggroup chứa tag này tới deviceId hiện tại 
        //      => do đó cần gọi hàm "gắn" taggroup - device
        // + b, nếu chưa thì trước khi gắn sẽ cần tạo 1 tag mới và 1 taggroup mới của nó sau đó mới gọi hàm "gắn" taggroup - device
        // B4. cập nhật bản description này cho device table
        // bước B3-B4 cần đặt vào chung 1 transaction

        // B0
        const device = await this.checkUserOwnerDevice(userId, dto.deviceId);
        if(!device) throw new ForbiddenException("Không có quyền truy cập");

        // B1. 
        if(device.description?.trim()) throw new ConflictException("Thiết bị này đã có mô tả rồi");
        // B2.
        const result = await this.nlpClientService.extractTags(dto.description);
        const valueTags = result.tags;
        
        // B3 - B4
        return await this.prismaService.$transaction(async (ts) =>
        {
            for(let i = 0; i < valueTags.length; i++)
            {
                valueTags[i] = valueTags[i].trim();
                if(valueTags[i].length == 0) continue;

                const Gettag = await this.isExistTag(userId, valueTags[i], ts);
                if(Gettag)// bước 3a
                {
                    // tạo liên kết taggroup (chứa tag này) - device rồi create description mới cho device này
                    await this.bindTaggroupDevice(Gettag.taggroupId, dto.deviceId, ts);
                }
                else// bước b
                {
                    // tạo tag, taggroup mới hoàn toàn
                    const new_taggroup = await ts.tagGroup.create({data: {userId:userId}});
                    await ts.tag.create({
                        data: {
                            userId: userId,
                            value: valueTags[i],
                            taggroupId: new_taggroup.id,
                        }
                    })

                    // tạo liên kết taggroup (chứa tag này) - device rồi create description mới cho device này
                    await this.bindTaggroupDevice(new_taggroup.id, dto.deviceId, ts);                    
                }
            }
            // B4
            return await ts.device.update({
                where: {
                    id: dto.deviceId,
                    userId: userId,
                    OR: [       // nghĩa là chỉ tìm cái mà có description null or ""
                        {description: null},
                        {description: ""},
                    ]
                },
                data: {description: dto.description.trim()},
                include: {
                    tagGroups: {
                        include: {tags: true}
                    }
                }
            })
        });
    }

    // 1.5. sửa mô tả của device đó: 
    async updateDescription(userId: number, dto: PutDescription)
    {
        // B1. kiểm tra quyền sở hữu device, user
        // B2. xóa hết tag cũ tới device đó - làm sạch như device này chưa hề có description
        //   + 2.1. từ device -> lấy tất cả các taggroup
        //   + 2.2. xóa liên kết giữ device và taggroup
        //   + 2.3. với các taggroup nào sau khi xóa xong mà ko còn liên kết tới device nào
        //      thì sẽ xóa taggroup đó và xóa cả các tag liên kết tới taggroup đó
        // B3. làm tương tự như createDescription
        // B2-3 phải trong 1 transaction
        const result = await this.nlpClientService.extractTags(dto.description);
        const valueTags = Array.isArray(result)? result : result.tags;

        // B1
        dto.description = dto.description.trim();
        const device = await this.checkUserOwnerDevice(userId, dto.deviceId);
        if(!device) throw new ForbiddenException("Không có quyền truy cập");

        if((device.description == null) || device.description.trim().length == 0) throw new BadRequestException("Thiết bị này chưa có mô tả để mà cập nhật");

        // B2 - B3
        return await this.prismaService.$transaction(async (ts) => {
            // B2.1. lấy taggroup từ deviceId
            const tagGroups = await ts.tagGroup.findMany({
                where: {
                    devices: {some: {id: dto.deviceId}}
                }
            })
            // B2.2. xóa liên kết <=> mỗi tagGroup sẽ xóa devices[id: dto.deviceId]
            // B2.3. với các taggroup nào sau khi xóa xong mà ko còn liên kết tới device nào
            //      thì sẽ xóa taggroup đó và xóa cả các tag liên kết tới taggroup đó
            for(let i = 0; i< tagGroups.length; i ++)
            {
                // xóa liên kết
                const new_tagGroup = await ts.tagGroup.update({
                    where: {id: tagGroups[i].id},
                    data: {
                        devices: {
                            disconnect: {id: dto.deviceId}
                        }
                    },
                    include: {devices: true}
                });
                // b2.3
                if(new_tagGroup.devices.length == 0)
                {
                    // xóa các tag mà nó chứa cái đã
                    await ts.tag.deleteMany({where: {taggroupId: new_tagGroup.id}});
                    // sau đó mới xóa nó
                    await ts.tagGroup.delete({where: {id: new_tagGroup.id}});
                }
            }

            // B3 - tạo mới ----------
            // B3.1. call api tới NLPServer để nhận lại danh sách các tags (trích xuất Tags) (đã call api ở ngoài trước đó r)
            // B3.2. kiểm tra Tag[i] đã tồn tại chưa,  
            // + a, nếu rồi thì tức là user đang muốn liên kết taggroup chứa tag này tới deviceId hiện tại 
            //      => do đó cần gọi hàm "gắn" taggroup - device
            // + b, nếu chưa thì trước khi gắn sẽ cần tạo 1 tag mới và 1 taggroup mới của nó sau đó mới gọi hàm "gắn" taggroup - device
            // B3.3. cập nhật bản description này cho device table
            // bước B3-B4 cần đặt vào chung 1 transaction
            for(let i = 0; i<valueTags.length; i++)
            {
                valueTags[i] = valueTags[i].trim();
                if(valueTags[i].length == 0) continue;
                const tag = await this.isExistTag(userId, valueTags[i], ts);
                // a, nếu rồi
                if(tag)
                {
                    await this.bindTaggroupDevice(tag.taggroupId, dto.deviceId, ts);
                }
                // b. nếu chưa
                else
                {
                    const newTagGroup = await ts.tagGroup.create({data: {userId: userId}});
                    const newTag = await ts.tag.create({
                        data: {
                            userId: userId,
                            value: valueTags[i],
                            taggroupId: newTagGroup.id,
                        }
                    })

                    await this.bindTaggroupDevice(newTagGroup.id, dto.deviceId, ts);
                }
            }

            return await ts.device.update({
                where: {
                    id: dto.deviceId,
                    userId: userId,
                },
                data: {description: dto.description.trim()},
                include: {
                    tagGroups: { 
                        include: {tags: true},
                    }
                }
            })

        });

    }

    
    // 2. POST /tag : tạo tag - jwt
    // tagValue!:string;
    // groupTagId?: number;
    // deviceId!: number;
    async create(dto: CreateTag, userId: number)
    {
        //B1 kiểu tra xem tagValue có bị trùng trong cùng 1 user ko
        //  + B1.1. nếu trùng : tức là đây là muốn tạo liên kết của taggroup này vs device đó (bỏ qua ko cần groupTagId từ dto hiện tại)
        //          - nhưng vẫn kiểm tra, nếu groupTagId tồn tại mà khác vs taggroup vs tagValue này thì trả lỗi
        //  + B1.2. nếu ko trùng (chưa tồn tại): tức là đang muốn tạo tag mới
        //      + 1.2.1. xét nếu có groupTagId => tạo từ đồng nghĩa: kiểm tra groupTag này chứa deviceId chưa
        //          - nếu rồi thì thôi
        //          - nếu chưa thì tạo liên kết là đc (tạo tag mới)
        //      + 1.2.2. nếu ko có => phải tự tạo 1 groupTag mới rồi liên kết vs device (tạo tag mới nữa)

        // B0 - kiểm tra quyền
        dto.tagValue = dto.tagValue.trim();
        if(dto.tagValue.length == 0) throw new BadRequestException("Tag không được để trống");

        const device = await this.checkUserOwnerDevice(userId, dto.deviceId);
        if(!device) throw new ForbiddenException("Không có quyền truy cập");

        // kiểm tra groupTagId này của user này ko
        if(dto.groupTagId != null) 
        {
            const checkGrouptag = await this.prismaService.tagGroup.findUnique({where: {id: dto.groupTagId, userId: userId}});
            if(!checkGrouptag) throw new ForbiddenException("Không có quyền truy cập");
        }

        // B1 kiểu tra xem tagValue có bị trùng trong cùng 1 user ko
        const tagExist = await this.isExistTag(userId, dto.tagValue);
        if(tagExist) 
        {
            // B1.1.
            //nếu trùng : tức là đây là muốn tạo liên kết của taggroup này vs device đó (bỏ qua ko cần groupTagId từ dto hiện tại)
            //          - nhưng vẫn kiểm tra, nếu groupTagId tồn tại mà khác vs taggroup vs tagValue này thì trả lỗi
            if(dto.groupTagId != null) 
            {
                if(tagExist.taggroupId != dto.groupTagId) throw new ConflictException("Không tin mâu thuẫn");
            }
            return await this.bindTaggroupDevice(tagExist.taggroupId, dto.deviceId, this.prismaService);
        }

        // B1.2. nếu ko trùng (chưa tồn tại): tức là đang muốn tạo tag mới
        //      + 1.2.1. xét nếu có groupTagId => tạo từ đồng nghĩa: kiểm tra groupTag này chứa deviceId chưa
        //          - nếu rồi thì thôi
        //          - nếu chưa thì tạo liên kết là đc (tạo tag mới)
        //      + 1.2.2. nếu ko có => phải tự tạo 1 groupTag mới rồi liên kết vs device (tạo tag mới nữa)
        return await this.prismaService.$transaction(async (ts) => {
            // 1.2.1.
            if(dto.groupTagId != null)  // tạo từ đồng nghĩa
            {
                await ts.tag.create({
                    data: {
                        userId: userId,
                        value: dto.tagValue,
                        taggroupId: dto.groupTagId,
                    }
                })
                // tồn tại liên kết r cx ko sao, prisma hoặc database tự xử lý
                return await this.bindTaggroupDevice(dto.groupTagId, dto.deviceId, ts);
            }
            //1.2.2. nếu ko có => phải tự tạo 1 groupTag mới rồi liên kết vs device (tạo tag mới nữa)
            else 
            {
                const newGroup = await ts.tagGroup.create({data: {userId: userId}});
                await ts.tag.create({data : {
                    userId: userId,
                    value: dto.tagValue,
                    taggroupId: newGroup.id,
                }})
                return await this.bindTaggroupDevice(newGroup.id, dto.deviceId, ts);
            }
        });
    }
    

    // 3. Delete /tag/{id} xóa tag - jwt (để xóa 1 taggroup thì xóa hết tag của taggroup đó là được)
    async delete(tagId: number, userId: number)
    {
        // B1 kiểm tra quyền sở hữu
        // B2 xóa tagId đó
        // B3 kiểm tra taggroup nếu tags rỗng thì cũng xóa luôn và prisma sẽ tự động xóa cả bản ghi taggroup - device
        return await this.prismaService.$transaction(async (ts) => {
            const tag = await ts.tag.findUnique({where: {id: tagId, userId: userId}});
            if(!tag) throw new ForbiddenException("Bạn không có quyền truy cập");

            await ts.tag.delete({where: {id: tagId}});

            const tagGroup = await ts.tagGroup.findUnique({
                where: {id: tag.taggroupId},
                include: {
                    _count: {select: {tags: true}}
                },
            })
            // vì 1 tag phải nằm trong chắc chắn 1 tagGroup, nếu ko có tagGroup thì logic hệ thống đang có vấn đề
            if(!tagGroup) throw new InternalServerErrorException("Hệ thống đang gặp vấn đề");
            if(tagGroup._count.tags == 0)
            {
                await ts.tagGroup.delete({where: {id: tagGroup.id}});
            }
            const m = (tagGroup._count.tags == 0)  ? ", kèm xóa luôn cả Tag Group này": "";
            return {
                message: `Xóa tag thành công${m}`
            };
        });
    }
    
    // 4. Lấy list taggroup và tag của 1 device (ở device)
    // GET /tag/taggroup/device/{id}
    async getTaggroupDevice(deviceid: number, userId: number)
    {
        // B1. Kiểm tra quyền sở hữu Device
        const device = await this.checkUserOwnerDevice(userId, deviceid);
        if(!device) throw new ForbiddenException("Không có quyền truy cập");

        return this.prismaService.tagGroup.findMany({
            where: {
                userId: userId,
                devices: {some: {id: deviceid}},
            },
            include: {tags: true},
        });
    }

    // 5. lấy list taggroup và tag của 1 user (ở user)
    async getTaggroupUser(userId: number)
    {
        return await this.prismaService.tagGroup.findMany({
            where: {
                userId: userId,
            },
            include: {tags: true}
        });
    }
}

// model TagGroup {
//   id        Int      @id @default(autoincrement())
//   createdAt DateTime @default(now())

//   // khóa ngoại
//   userId Int
//   user   User @relation(fields: [userId], references: [id])

//   tags    Tag[]
//   devices Device[] // prisma tự tạo bảng ánh xạ N-N

//   @@index([userId])
// }

// model Tag {
//   id        Int      @id @default(autoincrement())
//   userId    Int
//   value     String
//   createdAt DateTime @default(now())

//   // khóa ngoại
//   taggroupId Int
//   tagGroup   TagGroup @relation(fields: [taggroupId], references: [id])

//   @@unique([userId, value])
//   @@index([userId])
//   @@index([taggroupId])
// }