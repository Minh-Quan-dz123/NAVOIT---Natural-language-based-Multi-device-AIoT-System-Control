import { useState } from "react";

import type { MicrocontrollerType } from "../../6_types/microcontroller";
import { callGetMicrocontrollerTypes } from "../../5_apis/microcontrollerType";

import { callAdminCreateMicrocontrollerType, callAdminUpdateMicrocontrollerType, callAdminDeleteMicrocontrollerType } from "../../5_apis/admin";

import { useAdminData, panel, inputClass, primaryButton, secondaryButton, dangerButton } from "./useAdminData";

export function AdminMicrocontrollerTypePage()
{
    const {data, isLoading, error, message, refresh, runAction} = useAdminData<MicrocontrollerType[]>(callGetMicrocontrollerTypes);

    const [editingId, setEditingId] = useState<number | null>(null);
    const [typeName, setTypeName] = useState("");

    const microcontrollerTypes = data ?? [];

    // 1. Reset
    function resetForm()
    {
        setEditingId(null);
        setTypeName("");
    }

    // 2. Chỉnh sửa
    function handleEdit(item: MicrocontrollerType)
    {
        setEditingId(item.id);
        setTypeName(item.typeName);
    }

    // 3. Thêm hoặc sửa
    async function handleSave()
    {
        const name = typeName.trim().toLowerCase();

        if(!name || name.length > 64) return;

        let success = false;

        if(editingId == null)
        {
            success = await runAction(token => callAdminCreateMicrocontrollerType(name, token));
        }
        else
        {
            success = await runAction(token => callAdminUpdateMicrocontrollerType(editingId, name, token));
        }

        if(success) resetForm();
    }

    // 4. Xóa
    async function handleDelete(item: MicrocontrollerType)
    {
        if(!window.confirm(`Xóa loại vi điều khiển ${item.typeName}?`)) return;

        const success = await runAction(token => callAdminDeleteMicrocontrollerType(item.id, token));

        if(success && editingId === item.id) resetForm();
    }

    return (
        <div className="space-y-6">

            {/* Header */}
            <div className="flex items-center justify-between gap-3">

                <div>
                    <h1 className="text-2xl font-semibold">Quản lý loại vi điều khiển</h1>
                    <p className="text-app-muted mt-1">Quản lý các loại MCU được hỗ trợ.</p>
                </div>

                <button className={secondaryButton} disabled={isLoading} onClick={refresh}>
                    Tải lại
                </button>

            </div>

            {isLoading && <p className="text-app-muted">Đang xử lý...</p>}
            {error && <p className="text-red-500">{error}</p>}
            {message && <p className="text-green-600">{message}</p>}

            {/* Form */}
            <div className={panel}>

                <h2 className="font-semibold text-lg mb-4">
                    {editingId == null ? "Thêm loại vi điều khiển" : `Chỉnh sửa loại MCU #${editingId}`}
                </h2>

                <form className="flex flex-wrap gap-3"
                    onSubmit={e =>
                    {
                        e.preventDefault();
                        handleSave();
                    }}
                >

                    <input className={`${inputClass} flex-1 min-w-[180px]`}
                        placeholder="Tên loại MCU, ví dụ: esp32"
                        value={typeName}
                        required
                        maxLength={64}
                        disabled={isLoading}
                        onChange={e => setTypeName(e.target.value)}
                    />

                    <button type="submit" className={primaryButton} disabled={isLoading}>
                        {editingId == null ? "Thêm" : "Lưu thay đổi"}
                    </button>

                    <button type="button" className={secondaryButton}
                        disabled={isLoading}
                        onClick={resetForm}
                    >
                        Hủy / Làm mới
                    </button>

                </form>

            </div>

            {/* Danh sách */}
            <div className={panel}>

                <h2 className="font-semibold text-lg mb-4">
                    Danh sách loại vi điều khiển ({microcontrollerTypes.length})
                </h2>

                <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                        <thead className="bg-app-bg">
                            <tr>
                                <th className="p-3">ID</th>
                                <th className="p-3">Tên loại MCU</th>
                                <th className="p-3">Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>

                            {microcontrollerTypes.map(item => (
                                <tr key={item.id} className="border-t border-app-border">

                                    <td className="p-3">#{item.id}</td>
                                    <td className="p-3 font-medium">{item.typeName}</td>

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

                    {!isLoading && microcontrollerTypes.length === 0 && (
                        <p className="text-center text-app-muted p-6">Chưa có loại vi điều khiển.</p>
                    )}

                </div>

            </div>

        </div>
    );
}