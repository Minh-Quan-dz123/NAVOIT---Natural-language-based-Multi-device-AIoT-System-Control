import { useState } from "react";

import type { DeviceType } from "../../6_types/device";
import { callGetDeviceTypes } from "../../5_apis/deviceType";

import { callAdminCreateDeviceType, callAdminUpdateDeviceType, callAdminDeleteDeviceType } from "../../5_apis/admin";

import { useAdminData, panel, inputClass, primaryButton, secondaryButton, dangerButton } from "./useAdminData";

export function AdminDeviceTypePage()
{
    const {data, isLoading, error, message, refresh, runAction} = useAdminData<DeviceType[]>(callGetDeviceTypes);

    const [editingId, setEditingId] = useState<number | null>(null);
    const [typeName, setTypeName] = useState("");
    const [allowedStatuses, setAllowedStatuses] = useState("");

    const deviceTypes = data ?? [];

    // 1. Reset form
    function resetForm()
    {
        setEditingId(null);
        setTypeName("");
        setAllowedStatuses("");
    }

    // 2. Chỉnh sửa
    function handleEdit(deviceType: DeviceType)
    {
        setEditingId(deviceType.id);
        setTypeName(deviceType.typeName);
        setAllowedStatuses(deviceType.allowedStatuses.join(", "));
    }

    // 3. Thêm hoặc sửa
    async function handleSave()
    {
        const name = typeName.trim().toLowerCase();

        const statuses = allowedStatuses.split(",")
            .map(status => status.trim().toLowerCase())
            .filter(status => status !== "");

        if(!name || statuses.length === 0) return;

        const infor = {
            typeName: name,
            allowedStatuses: [...new Set(statuses)]
        };

        let success = false;

        if(editingId == null)
        {
            success = await runAction(token => callAdminCreateDeviceType(infor, token));
        }
        else
        {
            success = await runAction(token => callAdminUpdateDeviceType(editingId, infor, token));
        }

        if(success) resetForm();
    }

    // 4. Xóa
    async function handleDelete(deviceType: DeviceType)
    {
        if(!window.confirm(`Xóa loại thiết bị ${deviceType.typeName}?`)) return;

        const success = await runAction(token => callAdminDeleteDeviceType(deviceType.id, token));

        if(success && editingId === deviceType.id) resetForm();
    }

    return (
        <div className="space-y-6">

            {/* Header */}
            <div className="flex justify-between items-center gap-3">

                <div>
                    <h1 className="text-2xl font-semibold">Quản lý loại thiết bị</h1>
                    <p className="text-app-muted mt-1">Quản lý các loại thiết bị được hỗ trợ.</p>
                </div>

                <button className={secondaryButton} disabled={isLoading} onClick={refresh}>
                    Tải lại
                </button>

            </div>

            {isLoading && <p className="text-app-muted">Đang xử lý...</p>}
            {error && <p className="text-red-500">{error}</p>}
            {message && <p className="text-green-600">{message}</p>}

            {/* Form thêm và sửa */}
            <div className={panel}>

                <h2 className="font-semibold text-lg mb-4">
                    {editingId == null ? "Thêm loại thiết bị" : `Chỉnh sửa loại thiết bị #${editingId}`}
                </h2>

                <form className="space-y-4"
                    onSubmit={e =>
                    {
                        e.preventDefault();
                        handleSave();
                    }}
                >

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                        <div className="flex flex-col gap-2">
                            <label>Tên loại thiết bị</label>

                            <input className={inputClass}
                                placeholder="Ví dụ: light"
                                value={typeName}
                                disabled={isLoading}
                                required
                                onChange={e => setTypeName(e.target.value)}
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <label>Các trạng thái được hỗ trợ</label>

                            <input className={inputClass}
                                placeholder="ON, OFF"
                                value={allowedStatuses}
                                disabled={isLoading}
                                required
                                onChange={e => setAllowedStatuses(e.target.value)}
                            />

                            <p className="text-xs text-app-muted">Các trạng thái cách nhau bằng dấu phẩy.</p>
                        </div>

                    </div>

                    <div className="flex gap-2">

                        <button type="submit" className={primaryButton} disabled={isLoading}>
                            {editingId == null ? "Thêm loại thiết bị" : "Lưu thay đổi"}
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

            {/* Danh sách */}
            <div className={panel}>

                <h2 className="font-semibold text-lg mb-4">Danh sách loại thiết bị ({deviceTypes.length})</h2>

                <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                        <thead className="bg-app-bg">
                            <tr>
                                <th className="p-3">ID</th>
                                <th className="p-3">Tên loại</th>
                                <th className="p-3">Trạng thái hỗ trợ</th>
                                <th className="p-3">Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>

                            {deviceTypes.map(item => (
                                <tr key={item.id} className="border-t border-app-border">

                                    <td className="p-3">#{item.id}</td>
                                    <td className="p-3 font-medium">{item.typeName}</td>

                                    <td className="p-3">
                                        <div className="flex flex-wrap gap-2">

                                            {item.allowedStatuses.map(status => (
                                                <span key={status} className="px-2 py-1 rounded-md bg-primary-light text-primary-hover">
                                                    {status}
                                                </span>
                                            ))}

                                        </div>
                                    </td>

                                    <td className="p-3">
                                        <div className="flex gap-2">

                                            <button className={secondaryButton} disabled={isLoading}
                                                onClick={() => handleEdit(item)}
                                            >
                                                Sửa
                                            </button>

                                            <button className={dangerButton} disabled={isLoading}
                                                onClick={() => handleDelete(item)}
                                            >
                                                Xóa
                                            </button>

                                        </div>
                                    </td>

                                </tr>
                            ))}

                        </tbody>

                    </table>

                    {!isLoading && deviceTypes.length === 0 && (
                        <p className="text-center text-app-muted p-6">Chưa có loại thiết bị.</p>
                    )}

                </div>

            </div>

        </div>
    );
}