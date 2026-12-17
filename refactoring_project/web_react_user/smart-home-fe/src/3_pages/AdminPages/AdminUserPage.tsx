import { useState, useContext } from "react";

import { AuthContext } from "../../1_context/AuthProvider";
import type { User } from "../../6_types/user";

import { callAdminGetUsers } from "../../5_apis/admin";
import { callPatchUserProfile, callDeleteUserById } from "../../5_apis/user";

import { useAdminData, panel, inputClass, primaryButton, secondaryButton, dangerButton } from "./useAdminData";

export function AdminUserPage()
{
    const authContext = useContext(AuthContext);
    const currentUserId = authContext?.authInfor?.userCatalog?.id;

    const {data, isLoading, error, message, refresh, runAction} = useAdminData(callAdminGetUsers);

    const [textSearch, setTextSearch] = useState("");
    const [editingId, setEditingId] = useState<number | null>(null);

    const [username, setUsername] = useState("");
    const [phone, setPhone] = useState("");

    const users = data ?? [];

    const usersInTable = users.filter(user =>
    {
        const text = textSearch.trim().toLowerCase();

        return String(user.id).includes(text)
            || user.username.toLowerCase().includes(text)
            || (user.phone ?? "").includes(text);
    });

    // 1. Bật chỉnh sửa
    function handleEdit(user: User)
    {
        setEditingId(user.id);
        setUsername(user.username);
        setPhone(user.phone ?? "");
    }

    // 2. Lưu thông tin
    async function handleSave()
    {
        if(editingId == null || username.trim().length < 2) return;

        const success = await runAction(token => callPatchUserProfile(editingId, token, {
            username: username.trim(),
            phone: phone.trim()
        }));

        if(success) setEditingId(null);
    }

    // 3. Xóa tài khoản
    async function handleDelete(user: User)
    {
        if(user.id === currentUserId) return;

        if(!window.confirm(`Xóa tài khoản ${user.username} cùng thiết bị, lịch và tag của tài khoản này?`)) return;

        const success = await runAction(token => callDeleteUserById(user.id, token));

        if(success && editingId === user.id) setEditingId(null);
    }

    return (
        <div className="space-y-6">

            {/* Header */}
            <div className="flex items-center justify-between gap-3">

                <div>
                    <h1 className="text-2xl font-semibold">Quản lý người dùng</h1>
                    <p className="text-app-muted mt-1">Tổng số tài khoản: {data?.length ?? "—"}</p>
                </div>

                <button className={secondaryButton} disabled={isLoading} onClick={refresh}>
                    Tải lại
                </button>

            </div>

            {isLoading && <p className="text-app-muted">Đang xử lý...</p>}
            {error && <p className="text-red-500">{error}</p>}
            {message && <p className="text-green-600">{message}</p>}

            {/* Form chỉnh sửa */}
            {editingId != null && (
                <div className={panel}>

                    <h2 className="font-semibold text-lg mb-4">Chỉnh sửa tài khoản #{editingId}</h2>

                    <form className="flex flex-wrap gap-3"
                        onSubmit={e =>
                        {
                            e.preventDefault();
                            handleSave();
                        }}
                    >

                        <input className={inputClass} value={username}
                            placeholder="Tên đăng nhập"
                            minLength={2}
                            required
                            disabled={isLoading}
                            onChange={e => setUsername(e.target.value)}
                        />

                        <input className={inputClass} value={phone}
                            placeholder="Số điện thoại"
                            disabled={isLoading}
                            onChange={e => setPhone(e.target.value)}
                        />

                        <button type="submit" className={primaryButton} disabled={isLoading}>
                            Lưu thay đổi
                        </button>

                        <button type="button" className={secondaryButton}
                            disabled={isLoading}
                            onClick={() => setEditingId(null)}
                        >
                            Hủy
                        </button>

                    </form>

                </div>
            )}

            {/* Danh sách người dùng */}
            <div className={panel}>

                <input className={`${inputClass} w-full max-w-md mb-5`}
                    placeholder="Tìm theo ID, username hoặc số điện thoại..."
                    value={textSearch}
                    onChange={e => setTextSearch(e.target.value)}
                />

                <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                        <thead className="bg-app-bg">
                            <tr>
                                <th className="p-3">ID</th>
                                <th className="p-3">Username</th>
                                <th className="p-3">Số điện thoại</th>
                                <th className="p-3">Vai trò</th>
                                <th className="p-3">Ngày tạo</th>
                                <th className="p-3">Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>

                            {usersInTable.map(user => (
                                <tr key={user.id} className="border-t border-app-border">

                                    <td className="p-3">#{user.id}</td>
                                    <td className="p-3 font-medium">{user.username}</td>
                                    <td className="p-3">{user.phone || "—"}</td>

                                    <td className="p-3">
                                        <span className={`px-3 py-1 rounded-full ${user.role === "admin" ? "bg-purple-100 text-purple-600" : "bg-primary-light text-primary-hover"}`}>
                                            {user.role}
                                        </span>
                                    </td>

                                    <td className="p-3">
                                        {user.createAt ? new Date(user.createAt).toLocaleDateString("vi-VN") : "—"}
                                    </td>

                                    <td className="p-3">

                                        {user.id === currentUserId ? (
                                            <span className="text-app-muted">Tài khoản của bạn</span>
                                        ) : (
                                            <div className="flex gap-2">

                                                <button className={secondaryButton} disabled={isLoading}
                                                    onClick={() => handleEdit(user)}
                                                >
                                                    Sửa
                                                </button>

                                                <button className={dangerButton} disabled={isLoading}
                                                    onClick={() => handleDelete(user)}
                                                >
                                                    Xóa
                                                </button>

                                            </div>
                                        )}

                                    </td>

                                </tr>
                            ))}

                        </tbody>

                    </table>

                    {!isLoading && usersInTable.length === 0 && (
                        <p className="text-center text-app-muted p-6">Không tìm thấy người dùng.</p>
                    )}

                </div>

            </div>

        </div>
    );
}