import { apiRequest } from "./apiClient";

// 1. LẤY DANH SÁCH TAG GROUP CỦA DEVICE
export async function getDeviceTags(deviceId)
{
    return await apiRequest(
        `/api/device/${deviceId}/tags`
    );
}

// 2. CẬP NHẬT TAGS VÀ DESCRIPTION
export async function replaceDeviceTags(
    deviceId,
    tags,
    description = undefined
)
{
    const body = {
        tags: tags
    };

    // Không truyền Description khi chỉ sửa Tags.
    if (description !== undefined)
    {
        body.description = description;
    }

    return await apiRequest(
        `/api/device/${deviceId}/tags`,
        "PUT",
        body
    );
}