import { JwtAuthGuard } from "../../guards/jwtGuard/jwtAuth.guard";
import { RoleGuard } from "../../guards/roleGuard/roleAuth.guard";
import { Controller, Req, UseGuards, SetMetadata, Post, Body} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody } from "@nestjs/swagger";
import { NlpService } from "./nlp.service";
import { PostNaturalCommand } from "./dto/nlp.dto";



@ApiTags('Nlp')
@ApiBearerAuth()
@ApiResponse({ status: 400, description: 'Dữ liệu đầu vào không hợp lệ' })
@ApiResponse({ status: 401, description: 'Chưa xác thực hoặc JWT không hợp lệ' })
@ApiResponse({ status: 403, description: 'Không có quyền thực hiện thao tác' })
@Controller('nlp')
@UseGuards(JwtAuthGuard, RoleGuard)
@SetMetadata('roles', ['admin', 'user'])
export class NlpController
{
    constructor(private readonly nlpService: NlpService){}
    // 1. POST /nlp
    @Post()
    @ApiOperation({
        summary: 'Điều khiển thiết bị bằng ngôn ngữ tự nhiên',
        description: 'Phân tích câu lệnh, xác định thiết bị, xử lý lịch điều khiển và gửi lệnh qua MQTT.'
    })
    @ApiBody({ type: PostNaturalCommand })
    @ApiResponse({ status: 201, description: 'Đã gửi lệnh điều khiển tới MQTT Broker' })
    @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị phù hợp' })
    @ApiResponse({ status: 500, description: 'Lỗi xử lý phía Server' })
    @ApiResponse({ status: 503, description: 'Dịch vụ MQTT không khả dụng' })
    excuteNlp(@Req() req: any, @Body() dto: PostNaturalCommand)
    {
        return this.nlpService.excuteNlp(req.user.id, dto);
    }
}