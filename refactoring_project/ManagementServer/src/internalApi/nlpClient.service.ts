import { BadRequestException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios, {AxiosInstance} from 'axios';
import { ExtractTagsDto, ParseCommandDto } from "./dto/resultNlp.dto";

@Injectable()
export class NlpClientService
{
    private readonly client: AxiosInstance
    constructor(configService: ConfigService)
    {
        this.client = axios.create({
            baseURL: configService.getOrThrow<string>("NLP_SERVER_URL", "http://localhost:8000"),
            timeout: configService.getOrThrow<number>("NLP_SERVER_TIMEOUT", 10000),
            headers: {
                "Context-Type": "application/json",
                "Internal-Key": configService.getOrThrow<string>("INTERNAL_KEY"), // tên key tự do mình đặt
            }
        })
    }
    
    // 1. hàm trích tags từ description
    async extractTags(description: string)
    {
        if(description == null || description.trim().length == 0) throw new BadRequestException("Dữ liệu không hợp lệ");

        const response = await this.client.post<ExtractTagsDto>("/extract-tags", {text: description.trim()});
        return response.data;
    }

    // 2. hàm trích xuất intent, tags, schedules từ câu lệnh
    async parseCommand(naturalCommand: string)
    {
        if(naturalCommand == null || naturalCommand.trim().length == 0) throw new BadRequestException("Dữ liệu không hợp lệ");

        const response = await this.client.post<ParseCommandDto>("/parse-command", {text: naturalCommand.trim()});
        return response.data;
    }
}