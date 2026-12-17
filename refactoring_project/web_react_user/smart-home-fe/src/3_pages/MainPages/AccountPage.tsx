// gồm 4 khu vực:
// - Thông tin tài khoản: id, tên đăng nhập, số điện thoại, vai trò, ngày tạo tài khoản.
// - Chỉnh sửa thông tin: cho phép sửa username và phone.
// - Đổi mật khẩu: nhập mật khẩu cũ, mật khẩu mới và xác nhận mật khẩu mới.
// - Quản lý tài khoản: Đăng xuất và xóa tài khoản (có Modal xác nhận).

import { useContext, useState } from "react";
import { AuthContext } from "../../1_context/AuthProvider";
import { User, Pencil, Save, X, Lock, LogOut, Trash2 } from "lucide-react";
import { callPatchUserProfile, callPatchUserPassword, callDeleteUserById } from "../../5_apis/user";

export function AccountPage()
{
    // 1. State chỉnh sửa thông tin tài khoản
    const [isEditing, setIsEditing] = useState(false);
    const [username, setUsername] = useState("");
    const [phone, setPhone] = useState("");

    // 2. State đổi mật khẩu
    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    // 3. State xác nhận xóa tài khoản
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);

    // 4. State xử lý API
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // 5. Lấy thông tin tài khoản
    const authContext = useContext(AuthContext);
    const access_token = authContext?.authInfor?.access_token;
    const user = authContext?.authInfor?.userCatalog;

    if(authContext == null || user == null || !access_token)
    {
        return (
            <div className="bg-white border border-app-border rounded-lg p-10 text-center text-app-muted">
                Chưa có thông tin tài khoản.
            </div>
        );
    }

    // 6. Bật chế độ chỉnh sửa thông tin
    function handleEnableEdit()
    {
        if(!user || isLoading) return;

        setUsername(user.username);
        setPhone(String(user.phone ?? ""));
        setIsEditing(true);
        setError("");
        setMessage("");
    }

    // 7. Lưu thông tin tài khoản
    async function handleSaveProfile()
    {
        if(!user || !access_token || isLoading || !isEditing) return;

        setError("");
        setMessage("");

        if(username.trim().length < 2)
        {
            setError("Tên đăng nhập phải có ít nhất 2 ký tự.");
            return;
        }

        setIsLoading(true);

        try
        {
            const newInfor: {username?: string, phone?: string} = {};

            if(username.trim() !== user.username)
            {
                newInfor.username = username.trim();
            }

            if(phone.trim() !== String(user.phone ?? ""))
            {
                newInfor.phone = phone.trim();
            }

            if(Object.keys(newInfor).length === 0)
            {
                setIsEditing(false);
                return;
            }

            await callPatchUserProfile(user.id, access_token, newInfor);

            setIsEditing(false);
            setMessage("Cập nhật thông tin tài khoản thành công.");

            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setMessage("");
                setError("Đã cập nhật tài khoản nhưng chưa thể tải lại dữ liệu.");
            }
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể cập nhật thông tin tài khoản.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 8. Đổi mật khẩu
    async function handleChangePassword()
    {
        if(!access_token || isLoading) return;

        setError("");
        setMessage("");

        if(!oldPassword)
        {
            setError("Vui lòng nhập mật khẩu hiện tại.");
            return;
        }

        if(newPassword.length < 8 || newPassword.length > 64)
        {
            setError("Mật khẩu mới phải có từ 8 đến 64 ký tự.");
            return;
        }

        if(newPassword === oldPassword)
        {
            setError("Mật khẩu mới phải khác mật khẩu hiện tại.");
            return;
        }

        if(newPassword !== confirmPassword)
        {
            setError("Mật khẩu xác nhận không khớp.");
            return;
        }

        setIsLoading(true);

        try
        {
            await callPatchUserPassword(access_token, {
                oldPassword: oldPassword,
                newPassword: newPassword
            });

            setOldPassword("");
            setNewPassword("");
            setConfirmPassword("");

            setMessage("Đổi mật khẩu thành công.");
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể đổi mật khẩu. Vui lòng kiểm tra lại.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 9. Đăng xuất
    function handleLogout()
    {
        sessionStorage.removeItem("access_token");
        authContext?.setAuthInfor(null);
    }

    // 10. Mở Modal xác nhận xóa tài khoản
    function handleOpenDeleteAccount()
    {
        if(isLoading) return;

        setError("");
        setMessage("");
        setIsDeletingAccount(true);
    }

    // 11. Xóa tài khoản
    async function handleDeleteAccount()
    {
        if(!user || !access_token || isLoading || !isDeletingAccount) return;

        setIsLoading(true);
        setError("");
        setMessage("");

        try
        {
            await callDeleteUserById(user.id, access_token);

            setIsDeletingAccount(false);
            handleLogout();
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể xóa tài khoản. Vui lòng kiểm tra lại.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    return (
        <div className="space-y-6 text-app-text">

            {/* 1. Header */}
            <div>
                <h1 className="text-2xl font-semibold">Quản lý tài khoản</h1>

                <p className="mt-2 text-app-muted">
                    Xem và quản lý thông tin tài khoản của bạn.
                </p>
            </div>

            {/* Thông báo lỗi */}
            {error && !isDeletingAccount && (
                <div className="bg-red-50 border border-red-200 text-red-600 rounded-lg p-4">
                    {error}
                </div>
            )}

            {/* Thông báo thành công */}
            {message && (
                <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-4">
                    {message}
                </div>
            )}

            {/* 2. Thông tin tài khoản */}
            <div className="bg-white border border-app-border rounded-lg">

                {/* 2.1. Header */}
                <header className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-app-border">

                    <h2 className="text-lg font-semibold">
                        Thông tin tài khoản
                    </h2>

                    {/* Nút chỉnh sửa */}
                    {!isEditing && (
                        <button
                            className="flex items-center gap-2 px-4 py-2 border border-primary text-primary rounded-lg hover:bg-primary-light disabled:opacity-50"
                            disabled={isLoading}
                            onClick={handleEnableEdit}
                        >
                            <Pencil size={16} />
                            Chỉnh sửa
                        </button>
                    )}

                    {/* Nút hủy và lưu */}
                    {isEditing && (
                        <div className="flex items-center gap-2">

                            <button
                                className="flex items-center gap-2 px-4 py-2 border border-app-border rounded-lg hover:bg-gray-100 disabled:opacity-50"
                                disabled={isLoading}
                                onClick={() => setIsEditing(false)}
                            >
                                <X size={16} />
                                Hủy
                            </button>

                            <button
                                className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg disabled:opacity-50"
                                disabled={isLoading}
                                onClick={handleSaveProfile}
                            >
                                <Save size={16} />
                                {isLoading ? "Đang lưu..." : "Lưu thay đổi"}
                            </button>

                        </div>
                    )}

                </header>

                {/* 2.2. Nội dung */}
                <div className="p-6 space-y-6">

                    {/* Avatar và tên người dùng */}
                    <div className="flex items-center gap-4">

                        <div className="flex items-center justify-center w-20 h-20 bg-primary-light text-primary rounded-full">
                            <User size={40} />
                        </div>

                        <div>
                            <p className="text-xl font-semibold">
                                {user.username}
                            </p>

                            <p className="mt-1 text-sm text-app-muted">
                                {user.role === "admin" ? "Quản trị viên" : "Người dùng"}
                            </p>
                        </div>

                    </div>

                    {/* Thông tin chia thành 2 cột */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                        {/* 2.2.1. Cột trái */}
                        <div className="space-y-5">

                            {/* ID tài khoản */}
                            <div>
                                <p className="text-sm text-app-muted">ID tài khoản</p>
                                <p className="mt-1 font-medium">#{user.id}</p>
                            </div>

                            {/* Tên đăng nhập */}
                            <div>
                                <p className="text-sm text-app-muted mb-1">
                                    Tên đăng nhập
                                </p>

                                {!isEditing && (
                                    <p className="font-medium">{user.username}</p>
                                )}

                                {isEditing && (
                                    <input
                                        className="w-full border border-app-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                                        value={username}
                                        disabled={isLoading}
                                        onChange={e => setUsername(e.target.value)}
                                    />
                                )}
                            </div>

                            {/* Số điện thoại */}
                            <div>
                                <p className="text-sm text-app-muted mb-1">
                                    Số điện thoại
                                </p>

                                {!isEditing && (
                                    <p className="font-medium">
                                        {user.phone || "Chưa cập nhật"}
                                    </p>
                                )}

                                {isEditing && (
                                    <input
                                        type="tel"
                                        className="w-full border border-app-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                                        value={phone}
                                        placeholder="Nhập số điện thoại"
                                        disabled={isLoading}
                                        onChange={e => setPhone(e.target.value)}
                                    />
                                )}
                            </div>

                        </div>

                        {/* 2.2.2. Cột phải */}
                        <div className="space-y-5">

                            {/* Vai trò */}
                            <div>
                                <p className="text-sm text-app-muted mb-2">Vai trò</p>

                                <span className="bg-primary-light text-primary-hover px-3 py-1 rounded-full text-sm">
                                    {user.role === "admin" ? "Admin" : "User"}
                                </span>
                            </div>

                            {/* Ngày tạo tài khoản */}
                            <div>
                                <p className="text-sm text-app-muted">
                                    Ngày tạo tài khoản
                                </p>

                                <p className="mt-1 font-medium">
                                    {user.createAt ? new Date(user.createAt).toLocaleString("vi-VN") : "—"}
                                </p>
                            </div>

                            {/* Số lượng thiết bị */}
                            <div>
                                <p className="text-sm text-app-muted">
                                    Số lượng thiết bị
                                </p>

                                <p className="mt-1 font-medium">
                                    {user.devices?.length ?? 0}
                                </p>
                            </div>

                            {/* Số lượng vi điều khiển */}
                            <div>
                                <p className="text-sm text-app-muted">
                                    Số lượng vi điều khiển
                                </p>

                                <p className="mt-1 font-medium">
                                    {user.microcontrollers?.length ?? 0}
                                </p>
                            </div>

                        </div>

                    </div>

                </div>

            </div>

            {/* 3. Đổi mật khẩu */}
            <div className="bg-white border border-app-border rounded-lg">

                {/* 3.1. Header */}
                <header className="p-5 border-b border-app-border">

                    <div className="flex items-center gap-2">
                        <Lock size={20} className="text-primary" />
                        <h2 className="text-lg font-semibold">Đổi mật khẩu</h2>
                    </div>

                    <p className="mt-2 text-sm text-app-muted">
                        Mật khẩu mới phải có từ 8 đến 64 ký tự.
                    </p>

                </header>

                {/* 3.2. Form đổi mật khẩu */}
                <div className="p-6 space-y-5">

                    {/* Mật khẩu hiện tại */}
                    <div>
                        <label htmlFor="oldPassword" className="block text-sm font-medium mb-2">
                            Mật khẩu hiện tại
                        </label>

                        <input
                            id="oldPassword"
                            type="password"
                            autoComplete="current-password"
                            className="w-full border border-app-border rounded-lg px-3 py-2.5 outline-none focus:border-primary"
                            placeholder="Nhập mật khẩu hiện tại"
                            value={oldPassword}
                            disabled={isLoading}
                            onChange={e => setOldPassword(e.target.value)}
                        />
                    </div>

                    {/* Mật khẩu mới */}
                    <div>
                        <label htmlFor="newPassword" className="block text-sm font-medium mb-2">
                            Mật khẩu mới
                        </label>

                        <input
                            id="newPassword"
                            type="password"
                            autoComplete="new-password"
                            className="w-full border border-app-border rounded-lg px-3 py-2.5 outline-none focus:border-primary"
                            placeholder="Nhập mật khẩu mới"
                            value={newPassword}
                            disabled={isLoading}
                            onChange={e => setNewPassword(e.target.value)}
                        />
                    </div>

                    {/* Xác nhận mật khẩu mới */}
                    <div>
                        <label htmlFor="confirmPassword" className="block text-sm font-medium mb-2">
                            Xác nhận mật khẩu mới
                        </label>

                        <input
                            id="confirmPassword"
                            type="password"
                            autoComplete="new-password"
                            className="w-full border border-app-border rounded-lg px-3 py-2.5 outline-none focus:border-primary"
                            placeholder="Nhập lại mật khẩu mới"
                            value={confirmPassword}
                            disabled={isLoading}
                            onChange={e => setConfirmPassword(e.target.value)}
                        />
                    </div>

                    {/* Nút đổi mật khẩu */}
                    <div className="flex justify-end">

                        <button
                            className="flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-lg disabled:opacity-50"
                            disabled={isLoading}
                            onClick={handleChangePassword}
                        >
                            <Lock size={16} />
                            Đổi mật khẩu
                        </button>

                    </div>

                </div>

            </div>

            {/* 4. Quản lý tài khoản */}
            <div className="bg-white border border-app-border rounded-lg">

                <header className="p-5 border-b border-app-border">
                    <h2 className="text-lg font-semibold">Quản lý tài khoản</h2>
                </header>

                <div className="p-6 space-y-6">

                    {/* 4.1. Đăng xuất */}
                    <div className="flex flex-wrap items-center justify-between gap-4">

                        <div>
                            <p className="font-medium">Đăng xuất</p>

                            <p className="mt-1 text-sm text-app-muted">
                                Kết thúc phiên đăng nhập hiện tại.
                            </p>
                        </div>

                        <button
                            className="flex items-center gap-2 px-4 py-2 border border-app-border rounded-lg hover:bg-gray-100 disabled:opacity-50"
                            disabled={isLoading}
                            onClick={handleLogout}
                        >
                            <LogOut size={18} />
                            Đăng xuất
                        </button>

                    </div>

                    <div className="border-t border-app-border" />

                    {/* 4.2. Xóa tài khoản */}
                    <div className="flex flex-wrap items-center justify-between gap-4">

                        <div>
                            <p className="font-medium text-red-500">
                                Xóa tài khoản
                            </p>

                            <p className="mt-1 text-sm text-app-muted">
                                Yêu cầu xóa tài khoản khỏi hệ thống.
                            </p>
                        </div>

                        <button
                            className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-500 rounded-lg hover:bg-red-50 disabled:opacity-50"
                            disabled={isLoading}
                            onClick={handleOpenDeleteAccount}
                        >
                            <Trash2 size={18} />
                            Xóa tài khoản
                        </button>

                    </div>

                </div>

            </div>

            {/* 5. Modal xác nhận xóa tài khoản */}
            {isDeletingAccount && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
                    onClick={() =>
                    {
                        if(!isLoading) setIsDeletingAccount(false);
                    }}
                >

                    <div
                        className="w-full max-w-md bg-white rounded-lg shadow-xl p-6"
                        onClick={e => e.stopPropagation()}
                    >

                        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 text-red-500 mb-4">
                            <Trash2 size={24} />
                        </div>

                        <h2 className="text-xl font-semibold">
                            Xác nhận xóa tài khoản
                        </h2>

                        <p className="mt-3 text-app-muted">
                            Bạn có chắc chắn muốn xóa tài khoản {user.username} không?
                        </p>

                        <p className="mt-2 text-sm text-red-500">
                            Thao tác này không thể hoàn tác.
                        </p>

                        {error && (
                            <p className="mt-3 text-sm text-red-500">
                                {error}
                            </p>
                        )}

                        <div className="flex justify-end gap-3 mt-6">

                            <button
                                className="px-4 py-2 border border-app-border rounded-lg hover:bg-gray-100 disabled:opacity-50"
                                disabled={isLoading}
                                onClick={() => setIsDeletingAccount(false)}
                            >
                                Hủy bỏ
                            </button>

                            <button
                                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg disabled:opacity-50"
                                disabled={isLoading}
                                onClick={handleDeleteAccount}
                            >
                                {isLoading ? "Đang xóa..." : "Xóa tài khoản"}
                            </button>

                        </div>

                    </div>

                </div>
            )}

        </div>
    );
}