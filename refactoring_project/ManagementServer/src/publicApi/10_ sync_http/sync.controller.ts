import { Body, Controller, Delete, Param, ParseIntPipe, Post, Req, SetMetadata, UseGuards } from "@nestjs/common";
import { SyncScheduleService } from "./service/syncSchedule.service";
import { SyncDeviceService } from "./service/syncDevice.service";
import { JwtAuthGuard } from "../../guards/jwtGuard/jwtAuth.guard";
import { RoleGuard } from "../../guards/roleGuard/roleAuth.guard";
import { BindDeviceDto, ControlDeviceDto } from "./dto/syncDevice.dto";


import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody } from "@nestjs/swagger";


@Controller()
@UseGuards(JwtAuthGuard, RoleGuard)
@SetMetadata('roles', ['admin', 'user'])
export class SyncController 
{
    constructor(
        private readonly syncScheduleService: SyncScheduleService,
        private readonly syncDeviceService: SyncDeviceService,
    ){}

    //=============================== device ======================================

    // 1. Gắn thiết bị với vi điều khiển
    @Post('microcontroller/:id/bind/device')
    @ApiOperation({ summary: 'Gắn thiết bị với vi điều khiển' })
    @ApiParam({ name: 'id', type: Number, description: 'ID của vi điều khiển' })
    @ApiBody({ type: BindDeviceDto })
    @ApiResponse({ status: 201, description: 'Đã gửi yêu cầu liên kết thiết bị tới MCU' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị hoặc vi điều khiển' })
    @ApiResponse({ status: 409, description: 'GPIO đã được sử dụng' })
    bindDevice(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: BindDeviceDto )
    {
        return this.syncDeviceService.bindDevice(req.user.id, id, dto);
    }


    // 2. xóa liên kết thiết bị trên vi điều khiển
    @Delete('microcontroller/:id/bind/device')
    @ApiOperation({ summary: 'Xóa liên kết thiết bị với vi điều khiển' })
    @ApiParam({ name: 'id', type: Number, description: 'ID của vi điều khiển' })
    @ApiBody({ type: BindDeviceDto })
    @ApiResponse({ status: 200, description: 'Đã xóa liên kết trên Server hoặc thiết bị chưa được liên kết' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị hoặc vi điều khiển' })
    deleteDevice(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: BindDeviceDto )
    {
        return this.syncDeviceService.deleteDevice(req.user.id, id, dto);
    }


    // 3. api yêu cầu đồng bộ toàn bộ chân gpio của từng device của vi điều khiển x
    @Post('sync/microcontroller/:id/device')
    @ApiOperation({ 
        summary: 'Đồng bộ thiết bị trên vi điều khiển',
        description: 'Lấy danh sách thiết bị từ MCU và đồng bộ theo dữ liệu ưu tiên trên Server.'
    })
    @ApiParam({ name: 'id', type: Number, description: 'ID của vi điều khiển' })
    @ApiResponse({ status: 201, description: 'Đã gửi yêu cầu đồng bộ thiết bị tới MCU' })
    excuteSyncDevice(@Req() req: any, @Param('id', ParseIntPipe) id: number)
    {
        return this.syncDeviceService.excuteSync(req.user.id, id);
    }

    // ============================= Điều khiển thủ công ==========================
    // 4. bật, tắt thiết bị thủ công 
    // POST - /device/{id}/control
    @Post('device/:id/control')
    manualDeviceControl(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: ControlDeviceDto)
    {
        return this.syncDeviceService.manualDeviceControl(req.user.id, id, dto);
    }




    //=============================== lịch ======================================

    // 1. tạo 1 lịch trên device - hiện tại đang dùng câu lệnh rồi, ko cần xây thêm api này nữa
    // 2. xóa lịch thủ công
    @Delete('schedule/device/:id')
    @ApiOperation({
        summary: 'Xóa lịch hoạt động của thiết bị',
        description: 'Nếu thiết bị đã liên kết với MCU thì gửi yêu cầu hủy lịch. Nếu chưa liên kết thì xóa lịch trực tiếp trên Database.'
    })
    @ApiParam({ name: 'id', type: Number, description: 'ID của thiết bị' })
    @ApiResponse({ status: 200, description: 'Đã xóa lịch trên Server hoặc gửi yêu cầu xóa lịch tới MCU' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy vi điều khiển' })
    deleteSchedule(@Req() req: any, @Param('id', ParseIntPipe) id: number)
    {
        return this.syncScheduleService.deleteSchedule(req.user.id, id);
    }
    

    // 3. api yêu cầu đồng bộ lịch của từng device trên vi điều khiển x
    // POST /sync/microcontroller/{id}/schedule
    @Post('sync/microcontroller/:id/schedule')
    @ApiOperation({
        summary: 'Đồng bộ lịch hoạt động trên vi điều khiển',
        description: 'Gửi yêu cầu lấy thông tin lịch của toàn bộ thiết bị trên MCU. Kết quả được xử lý tại luồng MQTT Subscriber.'
    })
    @ApiParam({ name: 'id', type: Number, description: 'ID của vi điều khiển' })
    @ApiResponse({ status: 201, description: 'Đã gửi yêu cầu đồng bộ lịch tới MCU' })
    excuteSyncSchedule(@Req() req: any, @Param('id', ParseIntPipe) id: number)
    {
        return this.syncScheduleService.excuteSync(req.user.id, id);
    }

    
 
}