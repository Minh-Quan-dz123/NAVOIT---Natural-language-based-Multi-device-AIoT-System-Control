// component này ko chứa giao diện, chỉ call api và lưu thông tin user
import type { ReactNode } from "react"
import { createContext, useState, useEffect } from "react";
import type { AuthContextType } from "../6_types/auth";
import { callGetUserCatalog } from "../5_apis/user";
import { webSocketManager } from "./WebSocketManager";
import type { Dispatch, SetStateAction } from "react";

import { UPDATE_STATE } from "./WebSocketManager";

// Kiểu dữ liệu cung cấp cho component con
interface AuthContextData
{
    authInfor: AuthContextType | null;
    isLoading: boolean;
    setAuthInfor: Dispatch<SetStateAction<AuthContextType | null>>;
    refreshCatalog: () => Promise<void>;
}


export const AuthContext = createContext<AuthContextData|null>(null);


export function AuthProvider(component_con: {children: ReactNode})
{
    // B1. kiểm tra trong sessionStorage đã có thông tin user chưa
    // có rồi thì lấy token và call api lấy thông tin mới nhất rồi lưu vào state
    // rồi cho component lấy state đó qua contetx
    const [authInfor, setAuthInfor] = useState<AuthContextType|null>(null)
    const [isLoading, setIsLoading] = useState<boolean>(true)

    // hàm call api
    async function checkAuth()
    {
        const access_token = sessionStorage.getItem("access_token");
        if(!access_token?.trim())
        {
            // thì component con call api login thôi
            setAuthInfor(null);
            setIsLoading(false);
            return;
        }

        // có thì call api luôn
        try{
            const resdata = await callGetUserCatalog(access_token);
            // oke thì lưu
            setAuthInfor({
                access_token: access_token,
                userCatalog: resdata,
                isAuthorized: true,
            });

            
        }
        catch (error)
        {
            // Gọi API thất bại
            console.log(error);
            setAuthInfor(null);
        }
        setIsLoading(false)
        
    };

    // mặc định call api khi render
    useEffect(()=>
    {
        checkAuth();
    },[])

    // useEffect cho websocket cứ khi nào access_token thay đổi
    // tiện thể đăng ký hàm update state mỗi khi websocket nhận được sự kiện
    useEffect(() => {
        if(authInfor == null || authInfor.access_token == null)
        {
            webSocketManager.disconnect();
            return;
        }
        // định nghĩa các hàm update state, ko dùng checkAuth vì nếu có lỗi xảy ra nhưng token vẫn còn thì lại đưa về trang đăng nhập, ko hợp lý
        async function updateState() 
        {
            const access_token = sessionStorage.getItem("access_token");
            if(!access_token?.trim())
            {
                return;
            }

            // có thì call api luôn
            try{
                const resdata = await callGetUserCatalog(access_token);
                // oke thì lưu
                setAuthInfor(old =>
                {
                    if(old == null || old.access_token !== access_token) return old;

                    return {
                        ...old,
                        userCatalog: resdata
                    };
                });

                
            }
            catch (error)
            {
                // Gọi API thất bại
                console.log(error);
            }
            
        }

        // đăng ký 
        webSocketManager.subcribeFunctionCallback(UPDATE_STATE , updateState);

        webSocketManager.connect(authInfor.access_token);

        return () => { 
            // hủy các hàm đăng ký
            webSocketManager.disSubcribeFunctionCallback(UPDATE_STATE , updateState);

            webSocketManager.disconnect()
        } 
    }, [authInfor?.access_token])

    // các hàm khác
    // 1 refresh
    async function refreshCatalog()
    {
        const access_token = sessionStorage.getItem("access_token");
        if(!access_token?.trim()) return;

        const resdata = await callGetUserCatalog(access_token);

        setAuthInfor(old =>
        {
            if(old == null || old.access_token !== access_token) return old;

            return {
                ...old,
                userCatalog: resdata
            };
        });
    }

    // trả về con
    return (
        <AuthContext.Provider value={{authInfor, isLoading,setAuthInfor, refreshCatalog}}>
            {component_con.children}
        </AuthContext.Provider>
    )
}