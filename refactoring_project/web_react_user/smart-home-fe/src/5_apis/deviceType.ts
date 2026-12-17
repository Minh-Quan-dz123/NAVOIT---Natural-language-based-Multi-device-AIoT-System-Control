import axios from 'axios'

const BASE_URL = "http://localhost:3000";


// 1. GET /devicetype – Lấy danh sách loại thiết bị
// Header: Authorization: Bearer <access_token>

export async function callGetDeviceTypes(access_token: string)
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/devicetype`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 2. GET /devicetype/:id – Lấy thông tin một loại thiết bị
// Header: Authorization: Bearer <access_token>

// Request Parameters: id: number (Path).

// Request Body: Không có.
export async function callGetDeviceTypeById(id: number, access_token: string) 
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/devicetype/${id}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}