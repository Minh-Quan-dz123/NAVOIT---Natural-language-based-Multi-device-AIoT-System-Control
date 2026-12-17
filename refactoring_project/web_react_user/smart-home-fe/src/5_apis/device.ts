import axios from 'axios'

const BASE_URL = "http://localhost:3000";

// POST /device – Tạo thiết bị
// URL: http://localhost:3000/device
// Header:
// Authorization: Bearer <access_token>
// Request Body:
// {
//     deviceName: string;
//     deviceTypeId: number;
// }

export async function callPostDevice(inf: {deviceName: string, deviceTypeId: number}, access_token: string)
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");
    const res = await axios.post(`${BASE_URL}/device`,
        inf,
        {
            headers: {Authorization: `Bearer ${access_token}`}
        }
    );
    return res.data;
}

// 2. GET /device – Lấy danh sách thiết bị
// Request Parameters: Không có.
// Request Body: Không có.
export async function callGetDevice(access_token: string)
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");
    const res = await axios.get(`${BASE_URL}/device`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 3. GET /device/:id – Lấy thông tin một thiết bị
// Request Parameters:
export async function callGetDeviceById(deviceId: number, access_token: string)
{
    if(deviceId == null || deviceId <= 0)  throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/device/${deviceId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 4. PATCH /device/:id – Cập nhật thiết bị
// - id: number (Path) – ID thiết bị.
// Request Body:
// {
//     deviceName?: string;
//     deviceTypeId?: number;
// }

export async function callPatchDeviceById(deviceId: number, access_token: string, newInfor: {deviceName?: string, deviceTypeId?: number})
{
    if(deviceId == null || deviceId <= 0)  throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.patch(`${BASE_URL}/device/${deviceId}`, newInfor, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 5. DELETE /device/:id – Xóa thiết bị
// Request Parameters:
// - id: number (Path) – ID thiết bị.
// Response (200 OK):

export async function callDeleteDeviceById(deviceId: number, access_token: string)
{
    if(deviceId == null || deviceId <= 0)  throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.delete(`${BASE_URL}/device/${deviceId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 6. PATCH /device/:id/unbind – Giải phóng trạng thái pending
// Request Parameters:
// - id: number (Path) – ID thiết bị.

export async function callUnbindDeviceById(deviceId: number, access_token: string)
{
    if(deviceId == null || deviceId <= 0)  throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.patch(`${BASE_URL}/device/${deviceId}/unbind`, null, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}


