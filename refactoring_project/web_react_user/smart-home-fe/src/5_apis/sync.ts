import axios from 'axios';

const BASE_URL = "http://localhost:3000";

// 1. POST /microcontroller/:id/bind/device – Liên kết thiết bị với MCU
// Path: Microcontroller ID
// Body: deviceId, gpio
export async function callBindDevice(microcontrollerId: number, infor: {deviceId: number, gpio: number}, access_token: string)
{
    if(!Number.isInteger(microcontrollerId) || microcontrollerId <= 0) throw new TypeError("Microcontroller ID không hợp lệ");
    if(!Number.isInteger(infor.deviceId) || infor.deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(!Number.isInteger(infor.gpio) || infor.gpio < 0) throw new TypeError("GPIO không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.post(`${BASE_URL}/microcontroller/${microcontrollerId}/bind/device`, infor, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 2. DELETE /microcontroller/:id/bind/device – Hủy liên kết thiết bị với MCU
// Path: Microcontroller ID
// Body: deviceId, gpio
export async function callUnbindDevice(microcontrollerId: number, infor: {deviceId: number, gpio: number}, access_token: string)
{
    if(!Number.isInteger(microcontrollerId) || microcontrollerId <= 0) throw new TypeError("Microcontroller ID không hợp lệ");
    if(!Number.isInteger(infor.deviceId) || infor.deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(!Number.isInteger(infor.gpio) || infor.gpio < 0) throw new TypeError("GPIO không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.delete(`${BASE_URL}/microcontroller/${microcontrollerId}/bind/device`, {
        headers: {Authorization: `Bearer ${access_token}`},
        data: infor
    });

    return res.data;
}

// 3. POST /sync/microcontroller/:id/device – Đồng bộ thiết bị
// Path: Microcontroller ID
// Body: Không có
export async function callSyncDevices(microcontrollerId: number, access_token: string)
{
    if(!Number.isInteger(microcontrollerId) || microcontrollerId <= 0) throw new TypeError("Microcontroller ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.post(`${BASE_URL}/sync/microcontroller/${microcontrollerId}/device`, null, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 4. POST /device/:id/control – Điều khiển thiết bị trực tiếp
// Path: Device ID
// Body: action
export async function callControlDevice(deviceId: number, action: string, access_token: string)
{
    if(!Number.isInteger(deviceId) || deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(!action?.trim()) throw new TypeError("Action rỗng");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.post(`${BASE_URL}/device/${deviceId}/control`, {action}, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 5. POST /sync/microcontroller/:id/schedule – Đồng bộ lịch điều khiển
// Path: Microcontroller ID
// Body: Không có
export async function callSyncSchedules(microcontrollerId: number, access_token: string)
{
    if(!Number.isInteger(microcontrollerId) || microcontrollerId <= 0) throw new TypeError("Microcontroller ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.post(`${BASE_URL}/sync/microcontroller/${microcontrollerId}/schedule`, null, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

