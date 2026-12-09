import { apiRequest } from "./apiClient";

// Lấy danh sách User để cấp hoặc chuyển quyền MCU.
export async function getUsersForAssignment()
{
    const users = await apiRequest("/api/user");

    return users
        .filter(user => user.role === "User")
        .sort((a, b) => a.username.localeCompare(b.username));
}