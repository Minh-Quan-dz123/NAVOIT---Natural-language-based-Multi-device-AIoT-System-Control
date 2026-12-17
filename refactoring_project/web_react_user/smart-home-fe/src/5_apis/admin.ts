import axios from "axios";

import type { User } from "../6_types/user";
import type { Microcontroller } from "../6_types/microcontroller";

import { callGetDeviceTypes } from "./deviceType";
import { callGetMicrocontrollerTypes } from "./microcontrollerType";

const BASE_URL = "http://localhost:3000";

function getConfig(access_token: string)
{
    if(!access_token?.trim()) throw new TypeError("Access token rỗng");

    return {
        headers: {Authorization: `Bearer ${access_token}`}
    };
}

//  1. USER 

// GET /user - Lấy tất cả người dùng
export async function callAdminGetUsers(access_token: string): Promise<User[]>
{
    const res = await axios.get(`${BASE_URL}/user`, getConfig(access_token));
    return res.data;
}

// Sửa và xóa User: sử dụng lại các hàm trong user.ts


//  2. DEVICE TYPE 

// POST /devicetype
export async function callAdminCreateDeviceType(infor: {typeName: string, allowedStatuses: string[]}, access_token: string)
{
    const res = await axios.post(`${BASE_URL}/devicetype`, infor, getConfig(access_token));
    return res.data;
}

// PATCH /devicetype/:id
export async function callAdminUpdateDeviceType(id: number, infor: {typeName?: string, allowedStatuses?: string[]}, access_token: string)
{
    const res = await axios.patch(`${BASE_URL}/devicetype/${id}`, infor, getConfig(access_token));
    return res.data;
}

// DELETE /devicetype/:id
export async function callAdminDeleteDeviceType(id: number, access_token: string)
{
    const res = await axios.delete(`${BASE_URL}/devicetype/${id}`, getConfig(access_token));
    return res.data;
}


//3. MICROCONTROLLER TYPE

// POST /microcontrollertype
export async function callAdminCreateMicrocontrollerType(microcontrollerTypeName: string, access_token: string)
{
    const res = await axios.post(`${BASE_URL}/microcontrollertype`, {microcontrollerTypeName}, getConfig(access_token));
    return res.data;
}

// PATCH /microcontrollertype/:id
export async function callAdminUpdateMicrocontrollerType(id: number, newmicrocontrollerTypeName: string, access_token: string)
{
    const res = await axios.patch(`${BASE_URL}/microcontrollertype/${id}`, {newmicrocontrollerTypeName}, getConfig(access_token));
    return res.data;
}

// DELETE /microcontrollertype/:id
export async function callAdminDeleteMicrocontrollerType(id: number, access_token: string)
{
    const res = await axios.delete(`${BASE_URL}/microcontrollertype/${id}`, getConfig(access_token));
    return res.data;
}


// 4. MICROCONTROLLER 

// GET /microcontroller/admin
export async function callAdminGetMicrocontrollers(access_token: string): Promise<Microcontroller[]>
{
    const res = await axios.get(`${BASE_URL}/microcontroller/admin`, getConfig(access_token));
    return res.data;
}

// POST /microcontroller
export async function callAdminCreateMicrocontroller(infor: {macAddress: string, microcontrollerType: string}, access_token: string)
{
    const res = await axios.post(`${BASE_URL}/microcontroller`, infor, getConfig(access_token));
    return res.data;
}

// PATCH /microcontroller/:id
export async function callAdminUpdateMicrocontroller(id: number, microcontrollerTypeId: number, infor: {macAddress: string, microcontrollerType: string}, access_token: string)
{
    const res = await axios.patch(`${BASE_URL}/microcontroller/${id}`, infor, {
        ...getConfig(access_token),
        params: {microcontrollerTypeId}
    });

    return res.data;
}

// PATCH /microcontroller/:id/owner
export async function callAdminUpdateMicrocontrollerOwner(id: number, microcontrollerTypeId: number, newOwner: number, access_token: string)
{
    const res = await axios.patch(`${BASE_URL}/microcontroller/${id}/owner`, {newOwner}, {
        ...getConfig(access_token),
        params: {microcontrollerTypeId}
    });

    return res.data;
}

// . DELETE /microcontroller/:id
export async function callAdminDeleteMicrocontroller(id: number, microcontrollerTypeId: number, access_token: string)
{
    const res = await axios.delete(`${BASE_URL}/microcontroller/${id}`, {
        ...getConfig(access_token),
        params: {microcontrollerTypeId}
    });

    if(res.data?.count === 0)
    {
        throw new Error("Không tìm thấy vi điều khiển cần xóa.");
    }

    return res.data;
}


//  5. TỔNG QUAN

export async function callAdminGetOverview(access_token: string)
{
    const [users, microcontrollers, deviceTypes, microcontrollerTypes] = await Promise.all([
        callAdminGetUsers(access_token),
        callAdminGetMicrocontrollers(access_token),
        callGetDeviceTypes(access_token),
        callGetMicrocontrollerTypes(access_token)
    ]);

    return {
        users,
        microcontrollers,
        deviceTypes,
        microcontrollerTypes
    };
}