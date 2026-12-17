import axios from 'axios';

const BASE_URL = "http://localhost:3000";

// 1. POST /tag/description – tạo mô tả và trích xuất Tag cho thiết bị
export async function callPostDescription(infor: {description: string, deviceId: number}, access_token: string)
{
    if(!infor.description?.trim()) throw new TypeError("Mô tả rỗng");
    if(!Number.isInteger(infor.deviceId) || infor.deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.post(`${BASE_URL}/tag/description`, infor, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 2. PUT /tag/description – Cập nhật mô tả và Tag của thiết bị
export async function callPutDescription(infor: {description: string, deviceId: number}, access_token: string)
{
    if(!infor.description?.trim()) throw new TypeError("Mô tả rỗng");
    if(!Number.isInteger(infor.deviceId) || infor.deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.put(`${BASE_URL}/tag/description`, infor, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 3. POST /tag – Thêm Tag cho thiết bị
// groupTagId không bắt buộc
export async function callPostTag(infor: {tagValue: string, groupTagId?: number, deviceId: number}, access_token: string)
{
    if(!infor.tagValue?.trim()) throw new TypeError("Tag rỗng");
    if(!Number.isInteger(infor.deviceId) || infor.deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(infor.groupTagId != null && (!Number.isInteger(infor.groupTagId) || infor.groupTagId <= 0)) throw new TypeError("TagGroup ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.post(`${BASE_URL}/tag`, infor, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 4. DELETE /tag/:id – Xóa Tag
export async function callDeleteTagById(tagId: number, access_token: string)
{
    if(!Number.isInteger(tagId) || tagId <= 0) throw new TypeError("Tag ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.delete(`${BASE_URL}/tag/${tagId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 5. GET /tag/taggroup/device/:id – Lấy các TagGroup của thiết bị
export async function callGetTagGroupsByDeviceId(deviceId: number, access_token: string)
{
    if(!Number.isInteger(deviceId) || deviceId <= 0) throw new TypeError("Device ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/tag/taggroup/device/${deviceId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 6. GET /tag/taggroup – Lấy tất cả TagGroup của User
export async function callGetTagGroups(access_token: string)
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/tag/taggroup`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}