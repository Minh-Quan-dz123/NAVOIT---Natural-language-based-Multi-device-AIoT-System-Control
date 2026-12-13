import { BadRequestException} from "@nestjs/common";

// hàm từ 1 cụm chỉ thời gian => lấy ra được dạng unix times của nó
export function normalizeSchedule(naturalScheduleLanguage: string)
{
    // hàm này chỉ sử dụng cho 1 cụm - không hỗ trợ với các từ "chiều", "đêm" như 3 giờ chiều, ... user tự nói 15 giờ chiều
    // chuẩn hóa
    const nsl = naturalScheduleLanguage.normalize("NFC").trim().toLowerCase();

    // ví dụ 1: 3 giờ 14 phút 23 giây hoặc đảo lại thứ tự
    // ví dụ 2: 3 rưỡi 
    // ví dụ 3: 3 tiếng 24 phút
    // ví dụ 4: 2 tiếng rưỡi
    // ví dụ 5: 12 giờ rưỡi
    

    // công thức: số - khoảng trắng - tiếng|giờ|giúp|giây? - khoảng trắng? - rưỡi?
    const regex0 = /(\d+)(\s*)(tiếng|giờ|phút|giây)?(\s*)(rưỡi|dưỡi)?/g;
    const regex = new RegExp(regex0.source.normalize("NFC"), regex0.flags);
    const matches = [...nsl.matchAll(regex)]; // matches sẽ là mảng 2 chiều
    
    const output = {
        hour: 0, // nếu trả về -1 tức là có lỗi trong câu nói của người dùng đưa vào
        minute: 0,
        second: 0,
    };
    
    if(matches.length === 0) throw new BadRequestException("NormalizeSchedule: Dữ liệu lịch không hợp lệ");

    // matches[i][0] là toàn bộ cụm matches[i]
    for(let i = 0; i< matches.length; i++)
    {
        // số - khoảng trắng - tiếng|giờ|giúp|giây? - khoảng trắng? - rưỡi?
        // check lỗi
        if(matches[i][5] != null && matches[i][1] == null)
        {
            throw new BadRequestException(`NormalizeSchedule: Dữ liệu lịch không hợp lệ:\nCó ${matches[i][5]} nhưng không có số nào đằng trước`);
        }

        if((matches[i][3]=="giây".normalize("NFC") || matches[i][3]=="phút".normalize("NFC")) && (matches[i][5]!=null))
        {
            throw new BadRequestException(`NormalizeSchedule: Dữ liệu lịch không hợp lệ:\nCó ${matches[i][5]} nhưng không có số nào đằng trước`);
        }

        const isHalf = matches[i][5] != null;
        // trường hợp chỉ giờ có rưỡi : 3 rưỡi, 3 giờ rưỡi
        if(isHalf && (matches[i][3] != "phút".normalize("NFC") && matches[i][3] != "giây".normalize("NFC")))
        {
            output.hour = Number(matches[i][1]) + 0.5;
        }
        if(!isHalf )
        {
            if(matches[i][3] == "phút".normalize("NFC")) output.minute = Number(matches[i][1]);
            else if(matches[i][3] == "giây".normalize("NFC")) output.second = Number(matches[i][1]);
            else if(matches[i][3] == "giờ".normalize("NFC") || matches[i][3] == "tiếng".normalize("NFC")) output.hour = Number(matches[i][1]);
            else // ví dụ số "3"
            {
                throw new BadRequestException(`NormalizeSchedule: Dữ liệu lịch không hợp lệ:\nCó ${matches[i][5]} nhưng không có số nào đằng trước`);
            }
        }
        
    }
    return helperForNormalizeSchedule_Output(output); 

    // cần trả về dạng
    // {
    //     giờ: 3.5 (có rưỡi) hoặc 0
    //     phút: 32 hoặc 0
    //     giây: 208 hoặc 0
    // }
}

export function helperForNormalizeSchedule_Output(output: {
    hour: number;
    minute: number;
    second: number;
})
{
    if(output.hour % 1 == 0.5)
    {
        if(output.minute != 0)
        {
            throw new BadRequestException("Không được sử dụng rưỡi đồng thời với phút");
        }

        output.hour = Math.floor(output.hour);
        output.minute = 30; // 1 khi nói 3 tiếng rưỡi thì không có chuyện 3 tiếng rưỡi 23 phút cả
    }
    // cho phép vượt quá giá trị nếu đang nói về duration
    // if(output.hour>23 || output.hour < 0) output.error = "Giá trị giờ bị lỗi";
    // if(output.minute>59 || output.minute < 0) output.error = "giá trị phút bị lỗi";
    // if(output.second>59 || output.second < 0) output.error = "giá trị giây bị lỗi";

    return output;
}
