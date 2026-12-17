import axios from 'axios';

const BASE_URL = "http://localhost:3000";

// 1. GET /microcontrollertype – lấy danh sách loại MCU
export async function callGetMicrocontrollerTypes(access_token: string)
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/microcontrollertype`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 2. GET /microcontrollertype/:id – lấy thông tin 1 loại MCU
export async function callGetMicrocontrollerTypeById(id: number, access_token: string)
{
    if(!Number.isInteger(id) || id <= 0) throw new TypeError("MicrocontrollerType ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/microcontrollertype/${id}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}