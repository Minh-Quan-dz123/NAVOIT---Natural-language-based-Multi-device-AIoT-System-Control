import { Controller, Post, Param, Delete, Req, Body, UseGuards, SetMetadata, ParseIntPipe, Put, Get } from "@nestjs/common";
import { TagService } from "./tag.service";
import { JwtAuthGuard } from "../../guards/jwtGuard/jwtAuth.guard";
import { RoleGuard } from "../../guards/roleGuard/roleAuth.guard";
import { CreateTag, PutDescription } from "./dto/tag.dto";

import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody } from "@nestjs/swagger";

@ApiTags('Tag')
@ApiBearerAuth()
@ApiResponse({ status: 400, description: 'Dữ liệu đầu vào không hợp lệ' })
@ApiResponse({ status: 401, description: 'Chưa xác thực hoặc JWT không hợp lệ' })
@ApiResponse({ status: 403, description: 'Không có quyền thực hiện thao tác' })

@Controller('tag')
@UseGuards(JwtAuthGuard, RoleGuard)
@SetMetadata('roles', ['admin', 'user'])
export class TagController
{
    constructor(private readonly tagService: TagService){}

    // 1. Tạo 1 mô tả cho device và trích xuất Tags (sửa khác tạo mới vì logic lõi bên trong khác nhau)
    // /tag/description
    @Post('/description')
    @ApiOperation({
        summary: 'Tạo mô tả cho thiết bị',
        description: `
            - Kiểm tra quyền sở hữu thiết bị.
            - Chỉ cho phép tạo nếu thiết bị chưa có mô tả.
            - Gửi mô tả tới NLP Server để trích xuất Tags.
            - Nếu Tag đã tồn tại, liên kết TagGroup tương ứng với thiết bị.
            - Nếu Tag chưa tồn tại, tạo Tag và TagGroup mới.
            - Lưu mô tả và trả về thiết bị cùng danh sách TagGroup, Tag.
        `
    })
    @ApiBody({type: PutDescription})
    @ApiResponse({
        status: 201,
        description: 'Tạo mô tả và liên kết Tags thành công',
        schema: {
            example: {
                id: 1,
                userId: 2,
                description: "Bóng đèn phòng khách",
                tagGroups: [
                    {
                        id: 1,
                        userId: 2,
                        tags: [
                            {id: 1, value: "bóng đèn", taggroupId: 1}
                        ]
                    },
                    {
                        id: 2,
                        userId: 2,
                        tags: [
                            {id: 2, value: "phòng khách", taggroupId: 2}
                        ]
                    }
                ]
            }
        }
    })
    @ApiResponse({status: 409, description: 'Thiết bị đã có mô tả' })
    createDescription(@Body() dto: PutDescription, @Req() req: any)
    {
        return this.tagService.createDescription(req.user.id, dto);
    }

    // 1.5. sửa mô tả của device đó: 
    @Put('/description')
    @ApiOperation({
        summary: 'Cập nhật mô tả của thiết bị',
        description: `
            - Kiểm tra quyền sở hữu thiết bị.
            - Chỉ cho phép cập nhật nếu thiết bị đã có mô tả.
            - Trích xuất Tags từ mô tả mới bằng NLP Server.
            - Xóa toàn bộ liên kết giữa thiết bị và các TagGroup cũ.
            - Xóa TagGroup cũ và các Tag thuộc nhóm nếu nhóm không còn liên kết với thiết bị nào.
            - Tạo hoặc liên kết các TagGroup tương ứng với mô tả mới.
            - Cập nhật mô tả của thiết bị.
        `
    })
    @ApiBody({type: PutDescription})
    @ApiResponse({
        status: 200,
        description: 'Cập nhật mô tả thành công',
        schema: {
            example: {
                id: 1,
                userId: 2,
                description: "Bóng đèn nhà bếp",
                tagGroups: [
                    {
                        id: 1,
                        userId: 2,
                        tags: [
                            {id: 1, value: "bóng đèn", taggroupId: 1}
                        ]
                    },
                    {
                        id: 3,
                        userId: 2,
                        tags: [
                            {id: 3, value: "nhà bếp", taggroupId: 3}
                        ]
                    }
                ]
            }
        }
    })
    @ApiResponse({status: 400, description: 'Dữ liệu không hợp lệ hoặc thiết bị chưa có mô tả để cập nhật'})
    updateDescription(@Body() dto: PutDescription, @Req() req: any)
    {
        return this.tagService.updateDescription(req.user.id, dto);
    }


    // 2. POST /tag : tạo tag - jwt
    @Post()
    @ApiOperation({
        summary: 'Tạo Tag và liên kết TagGroup với thiết bị',
    })
    @ApiBody({type: CreateTag})
    @ApiResponse({
        status: 201,
        description: 'Tạo Tag hoặc liên kết TagGroup thành công',
        schema: {
            example: {
                tags: [
                    {id: 1, value: "đèn", userId: 2, taggroupId: 1},
                    {id: 2, value: "bóng điện", userId: 2, taggroupId: 1}
                ],
                devices: [
                    {id: 1, userId: 2, description: "Đèn phòng khách"},
                    {id: 2, userId: 2, description: "Đèn nhà bếp"}
                ]
            }
        }
    })
    @ApiResponse({status: 409, description: 'Tag đã tồn tại nhưng thuộc TagGroup khác với groupTagId được cung cấp'})
    create(@Body() dto: CreateTag, @Req() req: any)
    {
        return this.tagService.create(dto, req.user.id);
    }


    // 3. Delete /tag/{id} xóa tag - jwt (để xóa 1 taggroup thì xóa hết tag của taggroup đó là được)
    @Delete(':id')
    @ApiOperation({
        summary: 'Xóa một Tag',
        description: `
            - Xóa Tag khỏi TagGroup tương ứng.
            - Nếu TagGroup không còn Tag nào thì xóa luôn TagGroup.
            - Khi TagGroup bị xóa, các liên kết giữa TagGroup và Device cũng bị xóa.
        `
    })
    @ApiParam({
        name: 'id',
        type: 'integer',
        description: 'ID của Tag cần xóa',
        required: true,
        example: 1
    })
    @ApiResponse({
        status: 200,
        description: 'Xóa Tag thành công',
        content: {
            'application/json': {
                examples: {
                    deleteTag: {
                        summary: 'Chỉ xóa Tag',
                        value: {
                            message: "Xóa tag thành công"
                        }
                    },
                    deleteTagAndGroup: {
                        summary: 'Xóa cả Tag và TagGroup',
                        value: {
                            message: "Xóa tag thành công, kèm xóa luôn cả Tag Group này"
                        }
                    }
                }
            }
        }
    })
    @ApiResponse({status: 500, description: 'Lỗi hệ thống hoặc dữ liệu TagGroup không nhất quán'})
    delete(@Param('id',ParseIntPipe) id: number, @Req() req: any)
    {
        return this.tagService.delete(id, req.user.id);
    }

    

    // 4. Lấy list taggroup và tag của 1 device (ở device)
    // GET /tag/taggroup/device/{id}
    @Get('/taggroup/device/:id')
    @ApiOperation({
        summary: 'Lấy danh sách TagGroup và Tag của một thiết bị',
        description: `
            - Lấy toàn bộ TagGroup liên kết với thiết bị.
            - Mỗi TagGroup bao gồm danh sách các Tag thuộc nhóm đó.
        `
    })
    @ApiParam({
        name: 'id',
        type: 'integer',
        description: 'ID của thiết bị cần lấy danh sách TagGroup',
        required: true,
        example: 1
    })
    @ApiResponse({
        status: 200,
        description: 'Lấy danh sách TagGroup và Tag thành công',
        schema: {
            example: [
                {
                    id: 1,
                    userId: 2,
                    createdAt: "2026-12-10T10:00:00.000Z",
                    tags: [
                        {
                            id: 1,
                            userId: 2,
                            value: "đèn",
                            taggroupId: 1,
                            createdAt: "2026-12-10T10:00:00.000Z"
                        },
                        {
                            id: 2,
                            userId: 2,
                            value: "bóng điện",
                            taggroupId: 1,
                            createdAt: "2026-12-10T10:00:00.000Z"
                        }
                    ]
                }
            ]
        }
    })
    getTaggroupDevice(@Param('id',ParseIntPipe) id: number, @Req() req: any)
    {
        return this.tagService.getTaggroupDevice(id, req.user.id);
    }

    // 5. lấy list taggroup và tag của 1 user (ở user)
    // GET /tag/taggroup
    @Get('/taggroup')
    @ApiOperation({
        summary: 'Lấy toàn bộ TagGroup và Tag của User',
        description: `
            - Lấy toàn bộ TagGroup thuộc người dùng đang đăng nhập.
            - Mỗi TagGroup bao gồm danh sách các Tag thuộc nhóm đó.
        `
    })
    @ApiResponse({
        status: 200,
        description: 'Lấy danh sách TagGroup của User thành công',
        schema: {
            example: [
                {
                    id: 1,
                    userId: 2,
                    createdAt: "2026-12-10T10:00:00.000Z",
                    tags: [
                        {
                            id: 1,
                            userId: 2,
                            value: "đèn",
                            taggroupId: 1,
                            createdAt: "2026-12-10T10:00:00.000Z"
                        }
                    ]
                },
                {
                    id: 2,
                    userId: 2,
                    createdAt: "2026-12-10T10:00:00.000Z",
                    tags: [
                        {
                            id: 2,
                            userId: 2,
                            value: "phòng khách",
                            taggroupId: 2,
                            createdAt: "2026-12-10T10:00:00.000Z"
                        }
                    ]
                }
            ]
        }
    })
    getTaggroup(@Req() req: any)
    {
        return this.tagService.getTaggroupUser(req.user.id);
    }
       

}


