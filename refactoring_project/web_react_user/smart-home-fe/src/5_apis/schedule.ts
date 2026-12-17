import axios from 'axios';

const BASE_URL = "http://localhost:3000";

// 1. GET /schedule – lấy all lịch của mk
export async function callGetSchedules(access_token: string)
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/schedule`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 2. GET /schedule/:id – lấy 1 lịch
export async function callGetScheduleById(id: number, access_token: string)
{
    if(!Number.isInteger(id) || id <= 0) throw new TypeError("Schedule ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/schedule/${id}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 3. GET /schedule/device/:id – lấy schedule từ 1 device
export async function callGetScheduleByDeviceId(deviceId: number, access_token: string)
{
    if(!Number.isInteger(deviceId) || deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/schedule/device/${deviceId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 4. GET /schedule/microcontroller/:id – lấy danh sách lịch thuộc MCU
export async function callGetSchedulesByMicrocontrollerId(microcontrollerId: number, access_token: string)
{
    if(!Number.isInteger(microcontrollerId) || microcontrollerId <= 0) throw new TypeError("Microcontroller ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/schedule/microcontroller/${microcontrollerId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 5. DELETE /schedule/device/:id – hủy lịch của thiết bị
export async function callDeleteScheduleByDeviceId(deviceId: number, access_token: string)
{
    if(!Number.isInteger(deviceId) || deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.delete(`${BASE_URL}/schedule/device/${deviceId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}