import axios from 'axios'

const BASE_URL = "http://localhost:3000";

// 1. POST /nlp – Xử lý câu lệnh ngôn ngữ tự nhiên
export async function callPostNlp(text: string, access_token: string) 
{
    if(!text?.trim() || text?.length > 253) throw new TypeError("Câu quá dài hoặc rỗng");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");;
    // thống nhất dữ thường
    const res = await axios.post(`${BASE_URL}/nlp`, {naturalCommand: text.trim().toLowerCase()}, {
        headers: {
            Authorization: `Bearer ${access_token}`
        }
    });
    return res.data;
}
