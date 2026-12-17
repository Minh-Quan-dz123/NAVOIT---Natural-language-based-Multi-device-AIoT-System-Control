import { useState } from "react";

import type { Microcontroller, MicrocontrollerType } from "../../6_types/microcontroller";
import type { User } from "../../6_types/user";

import { callGetMicrocontrollerTypes } from "../../5_apis/microcontrollerType";

import {
    callAdminGetUsers,
    callAdminGetMicrocontrollers,
    callAdminCreateMicrocontroller,
    callAdminUpdateMicrocontroller,
    callAdminUpdateMicrocontrollerOwner,
    callAdminDeleteMicrocontroller
} from "../../5_apis/admin";

import { useAdminData, panel, inputClass, primaryButton, secondaryButton, dangerButton } from "./useAdminData";

interface MicrocontrollerPageData
{
    microcontrollers: Microcontroller[];
    microcontrollerTypes: MicrocontrollerType[];
    users: User[];
}

// Lấy toàn bộ dữ liệu cần thiết cho Page
async function loadPageData(access_token: string): Promise<MicrocontrollerPageData>
{
    const [microcontrollers, microcontrollerTypes, users] = await Promise.all([
        callAdminGetMicrocontrollers(access_token),
        callGetMicrocontrollerTypes(access_token),
        callAdminGetUsers(access_token)
    ]);

    return {
        microcontrollers,
        microcontrollerTypes,
        users
    };
}

export function AdminMicrocontrollerPage()
{
    const {data, isLoading, error, message, refresh, runAction} = useAdminData(loadPageData);

    // 1. State tìm kiếm
    const [textSearch, setTextSearch] = useState("");

    // 2. State thêm và sửa MCU
    const [editingId, setEditingId] = useState<number | null>(null);
    const [macAddress, setMacAddress] = useState("");
    const [microcontrollerType, setMicrocontrollerType] = useState("");

    // 3. State thay đổi chủ sở hữu
    const [ownerMcuId, setOwnerMcuId] = useState<number | null>(null);
    const [newOwner, setNewOwner] = useState(0);

    // 4. Lỗi nhập liệu
    const [validationError, setValidationError] = useState("");

    // 5. Dữ liệu
    const microcontrollers = data?.microcontrollers ?? [];
    const microcontrollerTypes = data?.microcontrollerTypes ?? [];
    const users = data?.users ?? [];

    const editingMcu = microcontrollers.find(mcu => mcu.id === editingId);
    const ownerMcu = microcontrollers.find(mcu => mcu.id === ownerMcuId);

    // 6. Lọc MCU
    const microcontrollersInTable = microcontrollers.filter(mcu =>
    {
        const text = textSearch.trim().toLowerCase();

        const owner = users.find(user => user.id === mcu.userId);

        return String(mcu.id).includes(text)
            || mcu.macAddress.toLowerCase().includes(text)
            || mcu.microcontrollerType.typeName.toLowerCase().includes(text)
            || (owner?.username ?? "").toLowerCase().includes(text);
    });

    // 7. Reset form
    function resetForm()
    {
        setEditingId(null);
        setMacAddress("");
        setMicrocontrollerType("");
        setValidationError("");
    }

    // 8. Chỉnh sửa thông tin
    function handleEdit(mcu: Microcontroller)
    {
        setEditingId(mcu.id);
        setMacAddress(mcu.macAddress);
        setMicrocontrollerType(mcu.microcontrollerType.typeName);

        setOwnerMcuId(null);
        setNewOwner(0);
        setValidationError("");
    }

    // 9. Thêm hoặc sửa MCU
    async function handleSave()
    {
        setValidationError("");

        const mac = macAddress.trim().replace(/[:-]/g, "").toUpperCase();

        if(!/^[0-9A-F]{12}$/.test(mac))
        {
            setValidationError("MAC Address không hợp lệ.");
            return;
        }

        if(!microcontrollerType)
        {
            setValidationError("Vui lòng chọn loại vi điều khiển.");
            return;
        }

        const infor = {
            macAddress: macAddress.trim(),
            microcontrollerType: microcontrollerType
        };

        let success = false;

        if(editingId == null)
        {
            success = await runAction(token => callAdminCreateMicrocontroller(infor, token));
        }
        else
        {
            if(!editingMcu)
            {
                setValidationError("Không tìm thấy vi điều khiển cần sửa.");
                return;
            }

            success = await runAction(token => callAdminUpdateMicrocontroller(
                editingMcu.id,
                editingMcu.microcontrollerTypeId,
                infor,
                token
            ));
        }

        if(success) resetForm();
    }

    // 10. Mở form thay đổi chủ sở hữu
    function handleOpenOwner(mcu: Microcontroller)
    {
        resetForm();

        setOwnerMcuId(mcu.id);
        setNewOwner(mcu.userId ?? 0);
    }

    // 11. Thay đổi chủ sở hữu
    async function handleChangeOwner()
    {
        if(!ownerMcu) return;

        if(!Number.isInteger(newOwner) || newOwner <= 0) return;

        if(!users.some(user => user.id === newOwner)) return;

        if(newOwner === ownerMcu.userId) return;

        if(!window.confirm(`Thay đổi chủ sở hữu của MCU #${ownerMcu.id}?`)) return;

        const success = await runAction(token => callAdminUpdateMicrocontrollerOwner(
            ownerMcu.id,
            ownerMcu.microcontrollerTypeId,
            newOwner,
            token
        ));

        if(success)
        {
            setOwnerMcuId(null);
            setNewOwner(0);
        }
    }

    // 12. Xóa MCU
    async function handleDelete(mcu: Microcontroller)
    {
        if(!window.confirm(`Xóa MCU #${mcu.id} có MAC ${mcu.macAddress}? Các liên kết thiết bị trên Server sẽ bị giải phóng.`)) return;

        const success = await runAction(token => callAdminDeleteMicrocontroller(
            mcu.id,
            mcu.microcontrollerTypeId,
            token
        ));

        if(success)
        {
            if(editingId === mcu.id) resetForm();

            if(ownerMcuId === mcu.id)
            {
                setOwnerMcuId(null);
                setNewOwner(0);
            }
        }
    }

    return (
        <div className="space-y-6">

            {/* 1. Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">

                <div>
                    <h1 className="text-2xl font-semibold">Quản lý vi điều khiển</h1>
                    <p className="text-app-muted mt-1">Quản lý MCU và quyền sở hữu trong hệ thống.</p>
                </div>

                <button className={secondaryButton}
                    disabled={isLoading}
                    onClick={refresh}
                >
                    Tải lại
                </button>

            </div>

            {isLoading && <p className="text-app-muted">Đang xử lý...</p>}
            {error && <p className="text-red-500">{error}</p>}
            {validationError && <p className="text-red-500">{validationError}</p>}
            {message && <p className="text-green-600">{message}</p>}

            {/* 2. Thống kê */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                <div className={panel}>
                    <p className="text-app-muted">Tổng số MCU</p>
                    <p className="text-3xl font-semibold mt-2">{data ? microcontrollers.length : "—"}</p>
                </div>

                <div className={panel}>
                    <p className="text-app-muted">Đã có chủ sở hữu</p>
                    <p className="text-3xl font-semibold text-primary mt-2">
                        {data ? microcontrollers.filter(mcu => mcu.userId != null).length : "—"}
                    </p>
                </div>

                <div className={panel}>
                    <p className="text-app-muted">Chưa có chủ sở hữu</p>
                    <p className="text-3xl font-semibold text-orange-500 mt-2">
                        {data ? microcontrollers.filter(mcu => mcu.userId == null).length : "—"}
                    </p>
                </div>

            </div>

            {/* 3. Form thêm hoặc chỉnh sửa */}
            <div className={panel}>

                <h2 className="text-lg font-semibold mb-4">
                    {editingId == null ? "Thêm vi điều khiển" : `Chỉnh sửa vi điều khiển #${editingId}`}
                </h2>

                <form className="space-y-4"
                    onSubmit={e =>
                    {
                        e.preventDefault();
                        handleSave();
                    }}
                >

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                        {/* MAC Address */}
                        <div className="flex flex-col gap-2">

                            <label>MAC Address</label>

                            <input className={inputClass}
                                placeholder="D8:BF:C0:80:0F:A0"
                                value={macAddress}
                                required
                                disabled={isLoading}
                                onChange={e => setMacAddress(e.target.value)}
                            />

                        </div>

                        {/* Loại MCU */}
                        <div className="flex flex-col gap-2">

                            <label>Loại vi điều khiển</label>

                            <select className={inputClass}
                                value={microcontrollerType}
                                required
                                disabled={isLoading}
                                onChange={e => setMicrocontrollerType(e.target.value)}
                            >

                                <option value="">Chọn loại vi điều khiển</option>

                                {microcontrollerTypes.map(item => (
                                    <option key={item.id} value={item.typeName}>
                                        {item.typeName}
                                    </option>
                                ))}

                            </select>

                        </div>

                    </div>

                    <div className="flex gap-2">

                        <button type="submit" className={primaryButton} disabled={isLoading}>
                            {editingId == null ? "Thêm vi điều khiển" : "Lưu thay đổi"}
                        </button>

                        <button type="button" className={secondaryButton}
                            disabled={isLoading}
                            onClick={resetForm}
                        >
                            Hủy / Làm mới
                        </button>

                    </div>

                </form>

            </div>

            {/* 4. Form thay đổi chủ sở hữu */}
            {ownerMcu != null && (
                <div className={panel}>

                    <h2 className="font-semibold text-lg mb-3">
                        Thay đổi chủ sở hữu MCU #{ownerMcu.id}
                    </h2>

                    <p className="text-sm text-app-muted mb-4">
                        MAC Address: {ownerMcu.macAddress}
                    </p>

                    <form className="flex flex-wrap items-center gap-3"
                        onSubmit={e =>
                        {
                            e.preventDefault();
                            handleChangeOwner();
                        }}
                    >

                        <select className={`${inputClass} flex-1 min-w-[200px]`}
                            value={newOwner}
                            disabled={isLoading}
                            onChange={e => setNewOwner(Number(e.target.value))}
                        >

                            <option value={0}>Chọn người dùng</option>

                            {users.map(user => (
                                <option key={user.id} value={user.id}>
                                    #{user.id} - {user.username}
                                </option>
                            ))}

                        </select>

                        <button type="submit" className={primaryButton}
                            disabled={isLoading || newOwner === 0 || newOwner === ownerMcu.userId}
                        >
                            Cập nhật chủ sở hữu
                        </button>

                        <button type="button" className={secondaryButton}
                            disabled={isLoading}
                            onClick={() =>
                            {
                                setOwnerMcuId(null);
                                setNewOwner(0);
                            }}
                        >
                            Hủy
                        </button>

                    </form>

                    <p className="text-xs text-orange-500 mt-3">
                        Không thể chuyển chủ sở hữu nếu MCU vẫn còn thiết bị liên kết.
                    </p>

                </div>
            )}

            {/* 5. Danh sách MCU */}
            <div className={panel}>

                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">

                    <h2 className="font-semibold text-lg">
                        Danh sách vi điều khiển
                    </h2>

                    <input className={`${inputClass} w-full max-w-sm`}
                        value={textSearch}
                        placeholder="Tìm ID, MAC, loại MCU, chủ sở hữu..."
                        onChange={e => setTextSearch(e.target.value)}
                    />

                </div>

                <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                        <thead className="bg-app-bg">

                            <tr>
                                <th className="p-3">ID</th>
                                <th className="p-3">MAC Address</th>
                                <th className="p-3">Loại MCU</th>
                                <th className="p-3">Chủ sở hữu</th>
                                <th className="p-3">Ngày tạo</th>
                                <th className="p-3">Thao tác</th>
                            </tr>

                        </thead>

                        <tbody>

                            {microcontrollersInTable.map(mcu =>
                            {
                                const owner = users.find(user => user.id === mcu.userId);

                                return (
                                    <tr key={mcu.id} className="border-t border-app-border">

                                        <td className="p-3">#{mcu.id}</td>

                                        <td className="p-3 font-medium">
                                            {mcu.macAddress}
                                        </td>

                                        <td className="p-3">
                                            {mcu.microcontrollerType.typeName}
                                        </td>

                                        <td className="p-3">

                                            {mcu.userId == null ? (
                                                <span className="text-orange-500">
                                                    Chưa có chủ
                                                </span>
                                            ) : (
                                                <span className="text-primary-hover">
                                                    {owner?.username ?? `User #${mcu.userId}`}
                                                </span>
                                            )}

                                        </td>

                                        <td className="p-3">
                                            {mcu.createAt ? new Date(mcu.createAt).toLocaleDateString("vi-VN") : "—"}
                                        </td>

                                        <td className="p-3">

                                            <div className="flex flex-wrap gap-2">

                                                <button className={secondaryButton}
                                                    disabled={isLoading}
                                                    onClick={() => handleEdit(mcu)}
                                                >
                                                    Sửa
                                                </button>

                                                <button className={secondaryButton}
                                                    disabled={isLoading}
                                                    onClick={() => handleOpenOwner(mcu)}
                                                >
                                                    {mcu.userId == null ? "Gán chủ" : "Đổi chủ"}
                                                </button>

                                                <button className={dangerButton}
                                                    disabled={isLoading}
                                                    onClick={() => handleDelete(mcu)}
                                                >
                                                    Xóa
                                                </button>

                                            </div>

                                        </td>

                                    </tr>
                                );
                            })}

                        </tbody>

                    </table>

                    {!isLoading && microcontrollersInTable.length === 0 && (
                        <p className="p-6 text-center text-app-muted">
                            Không tìm thấy vi điều khiển.
                        </p>
                    )}

                </div>

                <p className="mt-4 text-sm text-app-muted">
                    Hiển thị {microcontrollersInTable.length}/{microcontrollers.length} vi điều khiển.
                </p>

            </div>

        </div>
    );
}