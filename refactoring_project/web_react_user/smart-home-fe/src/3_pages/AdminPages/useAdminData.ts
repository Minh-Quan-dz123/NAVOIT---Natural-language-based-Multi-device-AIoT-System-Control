import { useState, useEffect, useContext, useCallback } from "react";
import axios from "axios";

import { AuthContext } from "../../1_context/AuthProvider";

function getErrorMessage(error: unknown)
{
    if(axios.isAxiosError(error))
    {
        const message = error.response?.data?.message;

        if(Array.isArray(message)) return message.join(", ");
        if(typeof message === "string") return message;
    }

    if(error instanceof Error) return error.message;

    return "Có lỗi xảy ra.";
}

export function useAdminData<T>(loadData: (access_token: string) => Promise<T>)
{
    const authContext = useContext(AuthContext);
    const access_token = authContext?.authInfor?.access_token;

    const [data, setData] = useState<T | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // 1. Tải dữ liệu
    const refresh = useCallback(async () =>
    {
        if(!access_token)
        {
            setError("Không có thông tin xác thực.");
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        setError("");

        try
        {
            const result = await loadData(access_token);
            setData(result);
        }
        catch(error)
        {
            setError(getErrorMessage(error));
        }
        finally
        {
            setIsLoading(false);
        }

    }, [access_token, loadData]);

    // 2. Tải dữ liệu khi vào Page
    useEffect(() =>
    {
        refresh();
    }, [refresh]);

    // 3. Thực hiện API thêm, sửa, xóa
    async function runAction(action: (access_token: string) => Promise<unknown>)
    {
        if(!access_token || isLoading) return false;

        setIsLoading(true);
        setError("");
        setMessage("");

        try
        {
            await action(access_token);
            setMessage("Thao tác thành công.");

            await refresh();

            return true;
        }
        catch(error)
        {
            setError(getErrorMessage(error));
            return false;
        }
        finally
        {
            setIsLoading(false);
        }
    }

    return {
        data,
        isLoading,
        error,
        message,
        refresh,
        runAction
    };
}

// Các class Tailwind dùng chung cho các trang Admin

export const panel = "bg-white border border-app-border rounded-lg p-5";

export const inputClass = "border border-app-border rounded-lg px-3 py-2 outline-none focus:border-primary disabled:opacity-50";

export const primaryButton = "px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg disabled:opacity-50";

export const secondaryButton = "px-4 py-2 border border-app-border rounded-lg hover:bg-gray-100 disabled:opacity-50";

export const dangerButton = "px-3 py-2 text-red-500 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50";