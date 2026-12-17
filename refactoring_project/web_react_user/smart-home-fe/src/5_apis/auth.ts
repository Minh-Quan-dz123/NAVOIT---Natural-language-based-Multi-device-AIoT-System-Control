// 1. POST /auth/register
// Request Body:
// {
//     username: string;
//     password: string;
//     phone?: string;
// }

// Response (201 Created):
// {
//     id: number;
//     username: string;
//     phone: string | null;
//     role: "user" | "admin";
// }
import axios from 'axios';

export interface RegisterInfor
{
    username: string;
    password: string;
    phone?: string;
}

export async function callRegister (infor: RegisterInfor)
{
    if(infor.username.trim().length < 2 || infor.password.length < 8) 
    {
        throw new TypeError("thông tin đăng ký phải đủ mạnh");
    }

    const response = await axios.post("http://localhost:3000/auth/register", infor);
    return response.data;
}


// 2. POST /auth/login
// Chức năng: Đăng nhập và lấy Access Token.

// Request Parameters: Không có.

// Request Body:
// {
//     username: string;
//     password: string;
// }


// Response (200 OK):
// {
//     access_token: string;
//     token_type: "Bearer";
// }
export interface LoginInfor
{
    username: string;
    password: string;
}

export async function callLogin (infor: LoginInfor)
{
    const res = await axios.post("http://localhost:3000/auth/login", infor)
    return res.data
}
