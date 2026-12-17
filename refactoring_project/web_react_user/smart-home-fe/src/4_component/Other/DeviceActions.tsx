import { useContext, useState } from "react";
import { Pencil, Plus, X, Power, Clock } from "lucide-react";

import { AuthContext } from "../../1_context/AuthProvider";
import type { CatalogDevice } from "../../6_types/device";

import { callPostDescription, callPutDescription, callPostTag, callDeleteTagById } from "../../5_apis/tag";
import { callControlDevice } from "../../5_apis/sync";
import { callDeleteScheduleByDeviceId } from "../../5_apis/schedule";

// Sau mỗi thao tác thành công, gọi refreshCatalog() để cập nhật dữ liệu trên toàn bộ giao diện.

interface DeviceActionsProps
{
    device: CatalogDevice;
    disabled?: boolean;
}

export function DeviceActions({device, disabled = false}: DeviceActionsProps)
{
    // 1. Thông tin tài khoản
    const authContext = useContext(AuthContext);
    const access_token = authContext?.authInfor?.access_token;

    // 2. State chỉnh sửa mô tả
    const [isEditingDescription, setIsEditingDescription] = useState(false);
    const [description, setDescription] = useState("");

    // 3. State thêm Tag
    const [tagValue, setTagValue] = useState("");
    const [tagGroupId, setTagGroupId] = useState<number>(0);

    // 4. State xử lý API
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // 5. Điều kiện khóa các nút
    const isDisabled = disabled || isLoading || !access_token;

    // 6. Kiểm tra thiết bị đã liên kết hay chưa
    const isBinded = device.bindingStatus === "binded"
        && device.microcontrollerId != null
        && device.gpio != null;

    // 7. Class Tailwind dùng chung
    const inputClass = "w-full border border-app-border rounded-lg px-3 py-2 outline-none focus:border-primary disabled:opacity-50";
    const primaryButton = "flex items-center justify-center gap-2 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg disabled:opacity-50";
    const secondaryButton = "px-4 py-2 border border-app-border rounded-lg hover:bg-gray-100 disabled:opacity-50";


    // 1. HÀM XỬ LÝ API DÙNG CHUNG

    async function runAction(action: (token: string) => Promise<unknown>, successMessage: string)
    {
        if(!access_token || isDisabled) return false;

        setIsLoading(true);
        setError("");
        setMessage("");

        try
        {
            await action(access_token);
            setMessage(successMessage);

            // Cập nhật lại Catalog
            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setError("Thao tác đã được gửi nhưng chưa thể tải lại dữ liệu.");
            }

            return true;
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể thực hiện thao tác. Vui lòng kiểm tra lại.");
            return false;
        }
        finally
        {
            setIsLoading(false);
        }
    }


    // 2. XỬ LÝ MÔ TẢ 

    // Bật chế độ chỉnh sửa mô tả
    function handleEditDescription()
    {
        setDescription(device.description ?? "");
        setIsEditingDescription(true);
        setError("");
        setMessage("");
    }

    // Lưu mô tả và trích xuất Tag
    async function handleSaveDescription()
    {
        const text = description.trim();

        if(!text)
        {
            setError("Mô tả không được để trống.");
            return;
        }

        const infor = {
            description: text,
            deviceId: device.id
        };

        let success = false;

        // Thiết bị chưa có mô tả
        if(!device.description?.trim())
        {
            success = await runAction(
                token => callPostDescription(infor, token),
                "Đã tạo mô tả và trích xuất Tag."
            );
        }
        else
        {
            // Thiết bị đã có mô tả
            success = await runAction(
                token => callPutDescription(infor, token),
                "Đã cập nhật mô tả và Tag."
            );
        }

        if(success)
        {
            setIsEditingDescription(false);
            setTagGroupId(0);
        }
    }


    // 3. XỬ LÝ TAG 

    async function handleAddTag()
    {
        const text = tagValue.trim().toLowerCase();

        if(!text)
        {
            setError("Tag không được để trống.");
            return;
        }

        // Kiểm tra TagGroup còn thuộc thiết bị hay không
        if(tagGroupId !== 0 && !device.tagGroups.some(group => group.id === tagGroupId))
        {
            setError("Nhóm Tag không còn tồn tại trên thiết bị.");
            return;
        }

        const infor: {
            tagValue: string;
            deviceId: number;
            groupTagId?: number;
        } = {
            tagValue: text,
            deviceId: device.id
        };

        // Nếu người dùng chọn nhóm có sẵn
        if(tagGroupId !== 0)
        {
            infor.groupTagId = tagGroupId;
        }

        const success = await runAction(
            token => callPostTag(infor, token),
            "Đã thêm Tag."
        );

        if(success)
        {
            setTagValue("");
            setTagGroupId(0);
        }
    }

    // Xóa Tag
    async function handleDeleteTag(tagId: number, value: string)
    {
        if(!window.confirm(`Xóa Tag "${value}"? Thao tác có thể ảnh hưởng đến các thiết bị dùng chung nhóm Tag này.`)) return;

        const success = await runAction(
            token => callDeleteTagById(tagId, token),
            "Đã xóa Tag."
        );

        if(success) setTagGroupId(0);
    }


    // 4. ĐIỀU KHIỂN THIẾT BỊ 
    async function handleControlDevice(action: string)
    {
        if(!isBinded || isDisabled) return;

        if(!device.deviceType.allowedStatuses.includes(action)) return;

        await runAction(
            token => callControlDevice(device.id, action, token),
            `Đã gửi yêu cầu điều khiển: ${action}.`
        );
    }


    // 5. HỦY LỊCH 
    async function handleCancelSchedule()
    {
        if(device.schedule == null || isDisabled) return;
        if(!window.confirm("Bạn có chắc chắn muốn hủy lịch của thiết bị này?")) return;

        await runAction(
            token => callDeleteScheduleByDeviceId(device.id, token),
            "Đã gửi yêu cầu hủy lịch."
        );
    }


    // 6. GIAO DIỆN 

    return (
        <div className="space-y-6 pt-6 border-t border-app-border">

            {/* Thông báo */}
            {isLoading && (
                <p className="text-sm text-app-muted">Đang xử lý...</p>
            )}

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-lg">
                    {error}
                </div>
            )}

            {message && (
                <div className="bg-green-50 border border-green-200 text-green-700 p-3 rounded-lg">
                    {message}
                </div>
            )}

            {/* 1. QUẢN LÝ MÔ TẢ */}
            <div className="space-y-3">

                <div className="flex items-center justify-between gap-3">

                    <h3 className="font-semibold text-lg">Mô tả thiết bị</h3>

                    {!isEditingDescription && (
                        <button className={secondaryButton}
                            disabled={isDisabled}
                            onClick={handleEditDescription}
                        >
                            <span className="flex items-center gap-2">
                                <Pencil size={16}/>
                                {device.description ? "Chỉnh sửa" : "Thêm mô tả"}
                            </span>
                        </button>
                    )}

                </div>

                {!isEditingDescription && (
                    <p className="bg-app-bg border border-app-border rounded-lg p-4 whitespace-pre-wrap break-words">
                        {device.description || "Chưa có mô tả thiết bị."}
                    </p>
                )}

                {isEditingDescription && (
                    <div className="space-y-3">

                        <textarea
                            className={inputClass}
                            rows={4}
                            value={description}
                            disabled={isDisabled}
                            placeholder="Ví dụ: Đây là đèn trần ở phòng khách tầng 2..."
                            onChange={e => setDescription(e.target.value)}
                        />

                        <p className="text-sm text-app-muted">
                            Hệ thống sẽ sử dụng NLP để trích xuất hoặc cập nhật các Tag từ mô tả.
                        </p>

                        <div className="flex flex-wrap gap-2">

                            <button className={primaryButton}
                                disabled={isDisabled || !description.trim()}
                                onClick={handleSaveDescription}
                            >
                                Lưu và trích xuất Tag
                            </button>

                            <button className={secondaryButton}
                                disabled={isLoading}
                                onClick={() => setIsEditingDescription(false)}
                            >
                                Hủy
                            </button>

                        </div>

                    </div>
                )}

            </div>


            {/* 2. QUẢN LÝ TAG */}
            <div className="space-y-4 border-t border-app-border pt-5">

                <h3 className="font-semibold text-lg">Quản lý Tag</h3>

                <p className="text-sm text-app-muted">
                    Các Tag trong cùng một nhóm được sử dụng để biểu diễn những từ đồng nghĩa.
                </p>

                {/* Danh sách các nhóm Tag */}
                {device.tagGroups.map(group => (
                    <div key={group.id}
                        className="bg-app-bg border border-app-border rounded-lg p-4 space-y-3"
                    >

                        <p className="text-sm font-medium">
                            Nhóm Tag #{group.id}
                        </p>

                        <div className="flex flex-wrap gap-2">

                            {group.tags.map(tag => (
                                <span key={tag.id}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary-light text-primary-hover rounded-lg text-sm"
                                >
                                    {tag.value}

                                    <button
                                        type="button"
                                        disabled={isDisabled}
                                        className="hover:text-red-500 disabled:opacity-50"
                                        onClick={() => handleDeleteTag(tag.id, tag.value)}
                                        title="Xóa Tag"
                                    >
                                        <X size={15}/>
                                    </button>

                                </span>
                            ))}

                        </div>

                        {group.tags.length === 0 && (
                            <p className="text-sm text-gray-400">Nhóm chưa có Tag.</p>
                        )}

                    </div>
                ))}

                {device.tagGroups.length === 0 && (
                    <p className="text-sm text-gray-400">Thiết bị chưa có Tag.</p>
                )}

                {/* Form thêm Tag */}
                <form className="space-y-3"
                    onSubmit={e =>
                    {
                        e.preventDefault();
                        handleAddTag();
                    }}
                >

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

                        <div className="space-y-2">

                            <label className="text-sm font-medium">
                                Nội dung Tag
                            </label>

                            <input className={inputClass}
                                value={tagValue}
                                disabled={isDisabled}
                                placeholder="Ví dụ: phòng sinh hoạt chung"
                                onChange={e => setTagValue(e.target.value)}
                            />

                        </div>

                        <div className="space-y-2">

                            <label className="text-sm font-medium">
                                Nhóm Tag
                            </label>

                            <select className={inputClass}
                                value={tagGroupId}
                                disabled={isDisabled}
                                onChange={e => setTagGroupId(Number(e.target.value))}
                            >

                                <option value={0}>Không chỉ định nhóm Tag</option>

                                {device.tagGroups.map(group => (
                                    <option key={group.id} value={group.id}>
                                        #{group.id} - {group.tags.map(tag => tag.value).join(", ")}
                                    </option>
                                ))}

                            </select>

                        </div>

                    </div>

                    <button type="submit"
                        className={primaryButton}
                        disabled={isDisabled || !tagValue.trim()}
                    >
                        <Plus size={18}/>
                        Thêm Tag
                    </button>

                </form>

            </div>


            {/* 3. ĐIỀU KHIỂN TRỰC TIẾP */}
            <div className="space-y-4 border-t border-app-border pt-5">

                <div className="flex items-center gap-2">

                    <Power size={22} className="text-primary"/>

                    <h3 className="font-semibold text-lg">
                        Điều khiển trực tiếp
                    </h3>

                </div>

                {!isBinded && (
                    <p className="text-sm text-orange-500">
                        Cần liên kết thiết bị với vi điều khiển trước khi điều khiển.
                    </p>
                )}

                {isBinded && (
                    <div className="flex flex-wrap gap-3">

                        {device.deviceType.allowedStatuses.map(action => (
                            <button key={action}
                                type="button"
                                disabled={isDisabled}
                                onClick={() => handleControlDevice(action)}
                                className={`px-5 py-3 rounded-lg font-medium text-white disabled:opacity-50 ${
                                    action.toLowerCase() === "off"
                                        ? "bg-gray-600 hover:bg-gray-700"
                                        : "bg-primary hover:bg-primary-hover"
                                }`}
                            >
                                {action.toLowerCase() === "on"
                                    ? "Bật thiết bị"
                                    : action.toLowerCase() === "off"
                                        ? "Tắt thiết bị"
                                        : action}
                            </button>
                        ))}

                        {device.deviceType.allowedStatuses.length === 0 && (
                            <p className="text-sm text-app-muted">
                                Chưa có hành động điều khiển được hỗ trợ.
                            </p>
                        )}

                    </div>
                )}

                <p className="text-xs text-app-muted">
                    Kết quả xử lý từ vi điều khiển sẽ được thông báo trong Chatbot qua WebSocket.
                </p>

            </div>


            {/* 4. HỦY LỊCH ĐIỀU KHIỂN */}
            <div className="space-y-3 border-t border-app-border pt-5">

                <div className="flex items-center gap-2">

                    <Clock size={22} className="text-primary"/>

                    <h3 className="font-semibold text-lg">
                        Quản lý lịch điều khiển
                    </h3>

                </div>

                {device.schedule == null && (
                    <p className="text-sm text-app-muted">
                        Thiết bị hiện không có lịch điều khiển.
                    </p>
                )}

                {device.schedule != null && (
                    <div className="space-y-3">

                        <div className="bg-app-bg rounded-lg border border-app-border p-4 space-y-2 text-sm">

                            <p>ID lịch: #{device.schedule.id}</p>
                            <p>Hành động: {device.schedule.action}</p>
                            <p>Delay: {device.schedule.delay ?? "—"}</p>
                            <p>Duration: {device.schedule.duration ?? "—"}</p>

                        </div>

                        <button
                            type="button"
                            className="px-4 py-2 border border-red-200 text-red-500 rounded-lg hover:bg-red-50 disabled:opacity-50"
                            disabled={isDisabled}
                            onClick={handleCancelSchedule}
                        >
                            Hủy lịch điều khiển
                        </button>

                    </div>
                )}

            </div>

        </div>
    );
}