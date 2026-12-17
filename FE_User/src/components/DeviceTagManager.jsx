
import { useEffect, useState } from "react";

import {
    getDeviceTags,
    replaceDeviceTags,
} from "../api/deviceTagApi";

import {
    extractDeviceTags,
} from "../api/naturalCommandApi";


export default function DeviceTagManager({
    device,
    onDescriptionChange,
})
{
    // ==========================================
    // 1. STATE
    // ==========================================

    const [groups, setGroups] = useState([]);

    const [description, setDescription] =
        useState(device.description || "");

    const [descriptionDraft, setDescriptionDraft] =
        useState("");

    const [editingDescription, setEditingDescription] =
        useState(false);

    const [tagText, setTagText] = useState("");

    const [editingGroupId, setEditingGroupId] =
        useState(null);

    const [loading, setLoading] = useState(true);
    const [ready, setReady] = useState(false);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const busy = loading || saving || !ready;


    // ==========================================
    // 2. TẢI TAGS TỪ REGISTRY
    // ==========================================

    useEffect(() =>
    {
        let active = true;

        async function load()
        {
            setLoading(true);
            setReady(false);
            setError("");

            try
            {
                const data = await getDeviceTags(
                    device.id
                );

                if (active)
                {
                    setGroups(data);
                    setReady(true);
                }
            }
            catch (err)
            {
                if (active)
                {
                    setError(err.message);
                }
            }
            finally
            {
                if (active)
                {
                    setLoading(false);
                }
            }
        }

        load();

        return () =>
        {
            active = false;
        };

    }, [device.id]);


    // ==========================================
    // 3. HÀM HỖ TRỢ
    // ==========================================

    function normalizeTag(value)
    {
        return value
            .normalize("NFC")
            .trim()
            .replace(/\s+/g, " ")
            .toLowerCase();
    }

    function clearMessages()
    {
        setError("");
        setSuccess("");
    }

    function resetTagForm()
    {
        setTagText("");
        setEditingGroupId(null);
    }

    // Mỗi TagGroup chỉ cần một Tag đại diện.
    // Registry sẽ tự tìm lại nhóm từ đồng nghĩa.
    function getGroupTags(excludedGroupId = null)
    {
        return groups
            .filter(group =>
                group.tagGroupId !== excludedGroupId
            )
            .map(group => group.tags[0])
            .filter(Boolean);
    }


    // ==========================================
    // 4. THÊM HOẶC SỬA TAG THỦ CÔNG
    // ==========================================

    async function handleSaveTag(event)
    {
        event.preventDefault();

        clearMessages();

        const value = normalizeTag(tagText);

        if (!value)
        {
            setError("Tag không được để trống.");
            return;
        }

        if (value.length > 150)
        {
            setError(
                "Tag không được quá 150 ký tự."
            );
            return;
        }

        const duplicated = groups.some(group =>
            group.tagGroupId !== editingGroupId &&
            group.tags.some(tag =>
                normalizeTag(tag) === value
            )
        );

        if (duplicated)
        {
            setError("Tag đã tồn tại.");
            return;
        }

        // Thêm mới: giữ toàn bộ nhóm cũ.
        // Sửa: loại nhóm đang sửa, thêm Tag mới.
        const newTags = getGroupTags(
            editingGroupId
        );

        newTags.push(value);

        if (newTags.length > 20)
        {
            setError("Chỉ hỗ trợ tối đa 20 TagGroup.");
            return;
        }

        setSaving(true);

        try
        {
            const result = await replaceDeviceTags(
                device.id,
                newTags
            );

            setGroups(result);

            setSuccess(
                editingGroupId === null
                    ? "Thêm Tag thành công."
                    : "Sửa Tag thành công."
            );

            resetTagForm();
        }
        catch (err)
        {
            setError(err.message);
        }
        finally
        {
            setSaving(false);
        }
    }


    // ==========================================
    // 5. CHỌN TAG ĐỂ SỬA
    // ==========================================

    function handleEditTag(group)
    {
        clearMessages();

        setEditingGroupId(group.tagGroupId);
        setTagText(group.tags[0] || "");
    }


    // ==========================================
    // 6. XÓA TAG
    // ==========================================

    async function handleDeleteTag(group)
    {
        const confirmed = window.confirm(
            `Xóa nhóm Tag "${group.tags.join(", ")}" khỏi Device này?`
        );

        if (!confirmed) return;

        clearMessages();
        setSaving(true);

        try
        {
            const newTags = getGroupTags(
                group.tagGroupId
            );

            const result = await replaceDeviceTags(
                device.id,
                newTags
            );

            setGroups(result);

            resetTagForm();

            setSuccess("Xóa Tag thành công.");
        }
        catch (err)
        {
            setError(err.message);
        }
        finally
        {
            setSaving(false);
        }
    }


    // ==========================================
    // 7. MỞ GIAO DIỆN SỬA MÔ TẢ
    // ==========================================

    function handleEditDescription()
    {
        clearMessages();

        setDescriptionDraft(description);
        setEditingDescription(true);
    }


    // ==========================================
    // 8. SINH TAGS TỪ MÔ TẢ MỚI
    // ==========================================

    async function handleSaveDescription()
    {
        clearMessages();

        const text = descriptionDraft.trim();

        if (!text)
        {
            setError(
                "Vui lòng nhập mô tả hoặc dùng nút Xóa mô tả."
            );
            return;
        }

        if (text.length > 500)
        {
            setError(
                "Mô tả không được quá 500 ký tự."
            );
            return;
        }

        if (groups.length > 0)
        {
            const confirmed = window.confirm(
                "Toàn bộ Tags cũ, kể cả Tags thêm thủ công, " +
                "sẽ được thay thế bằng Tags sinh từ mô tả mới."
            );

            if (!confirmed) return;
        }

        setSaving(true);

        try
        {
            // B1. Gửi mô tả đến NLP Server.
            const extracted = await extractDeviceTags(
                text
            );

            // B2. Nhận Tags mới.
            const newTags = extracted.tags;

            const newDescription =
                extracted.description || text;

            // B3. Thay thế Description và Tags
            // trong cùng một request đến Registry.
            const result = await replaceDeviceTags(
                device.id,
                newTags,
                newDescription
            );

            // B4. Cập nhật giao diện.
            setGroups(result);
            setDescription(newDescription);

            onDescriptionChange?.(newDescription);

            setEditingDescription(false);

            resetTagForm();

            setSuccess(
                "Đã lưu mô tả và sinh Tags mới."
            );
        }
        catch (err)
        {
            setError(err.message);
        }
        finally
        {
            setSaving(false);
        }
    }


    // ==========================================
    // 9. XÓA MÔ TẢ VÀ TOÀN BỘ TAGS
    // ==========================================

    async function handleDeleteDescription()
    {
        const confirmed = window.confirm(
            "Bạn có muốn xóa mô tả và toàn bộ Tags " +
            "của Device này không?"
        );

        if (!confirmed) return;

        clearMessages();
        setSaving(true);

        try
        {
            const result = await replaceDeviceTags(
                device.id,
                [],
                ""
            );

            setGroups(result);
            setDescription("");
            setDescriptionDraft("");

            onDescriptionChange?.(null);

            setEditingDescription(false);

            resetTagForm();

            setSuccess(
                "Đã xóa mô tả và toàn bộ Tags."
            );
        }
        catch (err)
        {
            setError(err.message);
        }
        finally
        {
            setSaving(false);
        }
    }


    // ==========================================
    // 10. GIAO DIỆN
    // ==========================================

    const inputClass =
        "w-full rounded-lg border border-gray-300 " +
        "p-3 text-sm disabled:opacity-50";

    return (
        <section className="ui-card space-y-6 p-6">

            <h2 className="ui-section-title">
                Quản lý mô tả và Tags
            </h2>

            {error && (
                <p className="ui-alert-error">
                    {error}
                </p>
            )}

            {success && (
                <p className="rounded-lg bg-green-50 p-3 text-green-700">
                    {success}
                </p>
            )}

            {loading && (
                <p>Đang tải Tags...</p>
            )}

            {saving && (
                <p className="text-sm text-blue-600">
                    Đang xử lý yêu cầu...
                </p>
            )}

            {/* =================================
                MÔ TẢ DEVICE
            ================================= */}

            <div className="space-y-3">

                <h3 className="font-semibold">
                    Mô tả thiết bị
                </h3>

                {editingDescription ? (
                    <>
                        <textarea
                            rows={4}
                            maxLength={500}
                            value={descriptionDraft}
                            disabled={busy}
                            className={inputClass}
                            onChange={event =>
                                setDescriptionDraft(
                                    event.target.value
                                )
                            }
                            placeholder="Nhập mô tả thiết bị..."
                        />

                        <p className="text-xs text-app-muted">
                            {descriptionDraft.length}/500 ký tự
                        </p>

                        <p className="text-sm text-amber-700">
                            Lưu mô tả sẽ thay thế toàn bộ Tags cũ.
                        </p>

                        <div className="flex flex-wrap gap-2">

                            <button
                                type="button"
                                disabled={busy}
                                onClick={handleSaveDescription}
                                className="ui-btn ui-btn-primary"
                            >
                                Lưu và sinh Tags
                            </button>

                            <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                    setEditingDescription(false)
                                }
                                className="ui-btn ui-btn-outline"
                            >
                                Hủy
                            </button>

                        </div>
                    </>
                ) : (
                    <>
                        <div className="rounded-lg bg-gray-50 p-4">
                            {description || "Chưa có mô tả."}
                        </div>

                        <div className="flex flex-wrap gap-2">

                            <button
                                type="button"
                                disabled={busy}
                                onClick={handleEditDescription}
                                className="ui-btn ui-btn-outline"
                            >
                                {description
                                    ? "Sửa mô tả"
                                    : "Thêm mô tả"}
                            </button>

                            {description && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={handleDeleteDescription}
                                    className="rounded-lg bg-red-100 px-4 py-2 text-red-700"
                                >
                                    Xóa mô tả
                                </button>
                            )}

                        </div>
                    </>
                )}
            </div>

            <hr />

            {/* =================================
                DANH SÁCH TAGS
            ================================= */}

            <div className="space-y-3">

                <h3 className="font-semibold">
                    Danh sách Tags ({groups.length}/20)
                </h3>

                {ready && groups.length === 0 && (
                    <p className="text-sm text-app-muted">
                        Thiết bị chưa có Tags.
                    </p>
                )}

                {groups.map(group => (
                    <div
                        key={group.tagGroupId}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                    >
                        <div>
                            <p className="font-medium">
                                {group.tags[0]}
                            </p>

                            {group.tags.length > 1 && (
                                <p className="text-xs text-app-muted">
                                    Từ đồng nghĩa:{" "}
                                    {group.tags.slice(1).join(", ")}
                                </p>
                            )}
                        </div>

                        <div className="flex gap-2">

                            <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                    handleEditTag(group)
                                }
                                className="rounded-lg bg-amber-100 px-3 py-2 text-amber-800"
                            >
                                Sửa
                            </button>

                            <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                    handleDeleteTag(group)
                                }
                                className="rounded-lg bg-red-100 px-3 py-2 text-red-700"
                            >
                                Xóa
                            </button>

                        </div>
                    </div>
                ))}

                {/* THÊM / SỬA TAG */}

                <form
                    onSubmit={handleSaveTag}
                    className="space-y-3"
                >
                    <label className="block text-sm font-medium">
                        {editingGroupId === null
                            ? "Thêm Tag mới"
                            : "Sửa Tag"}
                    </label>

                    <div className="flex flex-wrap gap-2">

                        <input
                            type="text"
                            value={tagText}
                            maxLength={150}
                            disabled={busy}
                            placeholder="Nhập Tag..."
                            className={inputClass}
                            onChange={event =>
                                setTagText(event.target.value)
                            }
                        />

                        <button
                            type="submit"
                            disabled={busy || !tagText.trim()}
                            className="ui-btn ui-btn-primary"
                        >
                            {editingGroupId === null
                                ? "Thêm Tag"
                                : "Lưu Tag"}
                        </button>

                        {editingGroupId !== null && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={resetTagForm}
                                className="ui-btn ui-btn-outline"
                            >
                                Hủy
                            </button>
                        )}

                    </div>
                </form>

            </div>
        </section>
    );
}
