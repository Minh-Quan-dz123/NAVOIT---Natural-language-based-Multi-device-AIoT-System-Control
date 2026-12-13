import { Controller, Get, Param, ParseIntPipe, Req, SetMetadata, UseGuards } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiResponse } from "@nestjs/swagger";
import { ScheduleService } from "./schedule.service";
import { JwtAuthGuard } from "../../guards/jwtGuard/jwtAuth.guard";
import { RoleGuard } from "../../guards/roleGuard/roleAuth.guard";

@ApiTags("Schedule")
@ApiBearerAuth()
@ApiResponse({status: 401, description: "Chưa xác thực"})
@ApiResponse({status: 403, description: "Không có quyền truy cập"})
@UseGuards(JwtAuthGuard, RoleGuard)
@SetMetadata("roles", ["user", "admin"])
@Controller("schedule")
export class ScheduleController
{
    constructor(private readonly scheduleService: ScheduleService){}

    // 1. GET /schedule
    @Get()
    @ApiOperation({summary: "Lấy toàn bộ lịch của người dùng"})
    getAll(@Req() req: any)
    {
        return this.scheduleService.getAll(req.user.id);
    }

    // 2. GET /schedule/:id
    @Get(":id")
    @ApiOperation({summary: "Lấy thông tin lịch theo ID"})
    @ApiParam({name: "id", type: Number, description: "ID của lịch"})
    @ApiResponse({status: 404, description: "Không tìm thấy lịch"})
    getById(@Req() req: any, @Param("id", ParseIntPipe) id: number)
    {
        return this.scheduleService.getById(req.user.id, id);
    }

    // 3. GET /schedule/device/:id
    @Get("device/:id")
    @ApiOperation({summary: "Lấy lịch của thiết bị"})
    @ApiParam({name: "id", type: Number, description: "ID của thiết bị"})
    getByDevice(@Req() req: any, @Param("id", ParseIntPipe) id: number)
    {
        return this.scheduleService.getByDevice(req.user.id, id);
    }

    // 4. GET /schedule/microcontroller/:id
    @Get("microcontroller/:id")
    @ApiOperation({summary: "Lấy toàn bộ lịch của vi điều khiển"})
    @ApiParam({name: "id", type: Number, description: "ID của vi điều khiển"})
    getByMicrocontroller(@Req() req: any, @Param("id", ParseIntPipe) id: number)
    {
        return this.scheduleService.getByMicrocontroller(req.user.id, id);
    }
}