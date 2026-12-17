import axios from 'axios';
import type { UserCatalog } from '../6_types/user';

const BASE_URL = "http://localhost:3000";

// 1. GET /user/catalog – Lấy toàn bộ thông tin tài khoản đang đăng nhập
export async function callGetUserCatalog(access_token: string): Promise<UserCatalog>
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/user/catalog`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data
}

// 2. GET /user/:id – Lấy thông tin User theo ID
export async function callGetUserById(userId: number, access_token: string)
{
    if(!Number.isInteger(userId) || userId <= 0) throw new TypeError("User ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.get(`${BASE_URL}/user/${userId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 3. PATCH /user/profile/:id – Cập nhật thông tin User
export async function callPatchUserProfile(userId: number, access_token: string, newInfor: {username?: string, phone?: string})
{
    if(!Number.isInteger(userId) || userId <= 0) throw new TypeError("User ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.patch(`${BASE_URL}/user/profile/${userId}`, newInfor, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 4. PATCH /user/password – Thay đổi mật khẩu
export async function callPatchUserPassword(access_token: string, infor: {oldPassword: string, newPassword: string})
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");
    if(infor.newPassword.length < 8 || infor.newPassword.length > 64) throw new TypeError("Mật khẩu mới không hợp lệ");

    const res = await axios.patch(`${BASE_URL}/user/password`, infor, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}

// 5. DELETE /user/:id – Xóa tài khoản
export async function callDeleteUserById(userId: number, access_token: string)
{
    if(!Number.isInteger(userId) || userId <= 0) throw new TypeError("User ID không hợp lệ");
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    const res = await axios.delete(`${BASE_URL}/user/${userId}`, {headers: {Authorization: `Bearer ${access_token}`}});
    return res.data;
}