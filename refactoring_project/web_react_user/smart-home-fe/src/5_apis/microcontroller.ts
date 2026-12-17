import axios from 'axios';

const BASE_URL = "http://localhost:3000";

// 1. GET /microcontroller – lấy danh sách MCU
export async function callGetMicrocontrollers(access_token: string)
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/microcontroller`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 2. GET /microcontroller/:id – Lấy infor 1 MCU
// Path: id
// Query: microcontrollerTypeId
export async function callGetMicrocontrollerById(id: number, microcontrollerTypeId: number, access_token: string)
{
    if(!Number.isInteger(id) || id <= 0) throw new TypeError("Microcontroller ID không hợp lệ");
    if(!Number.isInteger(microcontrollerTypeId) || microcontrollerTypeId <= 0) throw new TypeError("MicrocontrollerType ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/microcontroller/${id}`, {
        headers: {Authorization: `Bearer ${access_token}`},
        params: {microcontrollerTypeId}
    });

    return res.data;
}

// 3. GET /microcontroller/:id/devices – Lấy danh sách thiết bị thuộc MCU
// Path: id
// Query: microcontrollerTypeId
export async function callGetMicrocontrollerDevices(id: number, microcontrollerTypeId: number, access_token: string)
{
    if(!Number.isInteger(id) || id <= 0) throw new TypeError("Microcontroller ID không hợp lệ");
    if(!Number.isInteger(microcontrollerTypeId) || microcontrollerTypeId <= 0) throw new TypeError("MicrocontrollerType ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/microcontroller/${id}/devices`, {
        headers: {Authorization: `Bearer ${access_token}`},
        params: {microcontrollerTypeId}
    });

    return res.data;
}