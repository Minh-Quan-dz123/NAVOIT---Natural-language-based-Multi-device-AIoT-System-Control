import { useState } from "react";
import { useContext } from "react";
import { Link } from "react-router-dom";

// 2. POST /auth/login
// Chức năng: Đăng nhập và lấy Access Token.

// Request Parameters: Không có.

// Request Body:
// {
//     username: string;
//     password: string;
// }


// Response (200 OK):
// {
//     access_token: string;
//     token_type: "Bearer";
// }
// export interface LoginInfor
// {
//     username: string;
//     password: string;
// }

// export async function callLogin (infor: LoginInfor)
// {
//     const res = await axios.post("http://localhost:3000/auth/login", infor)
//     return res.data
// }

import { callLogin } from "../../5_apis/auth";
import type { LoginInfor } from "../../5_apis/auth";
import { AuthContext } from "../../1_context/AuthProvider";
import { callGetUserCatalog } from "../../5_apis/user";
import { Eye, EyeOff } from "lucide-react";

export function LoginPage()
{
    const authContext = useContext(AuthContext)

    // 1 thông tin nhập
    const [loginInfor, setLoginInfor] = useState<LoginInfor>({username: "", password: ""});

    // 2. khác
    const [err, setErr] = useState("");
    const [isLoading, setIsloading] = useState(false);


    async function handleLoginButton()
    {
        if(authContext == null)
        {
            setErr("Lỗi nội bộ Frontend");
            return;
        }
        if(isLoading) return;
        try
        {   
            setIsloading(true);
            setErr("");
            // 1. call api lấy access_token
            // đăng nhập, lấy được token rồi lưu vào sessionStorage rồi cập nhật 
            // ngược lại cho AuthLayout
            const resData = await callLogin(loginInfor);
            if(resData == null ) 
            { 
                setErr("Server phản hồi về rỗng");
                return;
            }
            if(!resData.access_token) 
            {
                setErr("Không tìm thấy access_token trong phản hồi của Server");
                return;
            }
            // lưu vào store
            sessionStorage.setItem("access_token", resData.access_token);

            // 2. call api lấy useCatalog
            const useCatalog = await callGetUserCatalog(resData.access_token)
            if(!useCatalog) 
            {
                setErr("Không tìm thấy access_token trong phản hồi của Server");
                return;
            }

            // cập nhật lên cha
            authContext.setAuthInfor({
                access_token: resData.access_token,
                userCatalog: useCatalog,
                isAuthorized: true
            })


        }
        catch (error)
        {
            if(error instanceof Error)
                setErr(error.message);
            else
                setErr("Đăng nhập thất bại");
        }
        finally{setIsloading(false);}
    }

    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="w-full">
            {/* 1. Tiêu đề */}
            <div className="mb-8">

                <p className="text-xs font-semibold tracking-widest text-primary mb-3">
                    TÀI KHOẢN
                </p>

                <h1 className="text-3xl font-semibold tracking-tight text-app-text">
                    Đăng nhập
                </h1>

                <p className="mt-3 text-sm text-app-muted">
                    Chào mừng thí chủ trở lại. Đăng nhập để quản lý hệ thống Smart Home.
                </p>

            </div>

            {/* 2. Điền thông tin */}
            <form className="flex flex-col gap-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    handleLoginButton();
                }}
            >
                {/* tên đăng nhập */}
                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-app-text">
                        Tên đăng nhập
                    </label>

                    <input
                        type="text"
                        placeholder="Nhập tên đăng nhập"
                        value={loginInfor.username}
                        onChange={(e) => setLoginInfor(old => ({
                            ...old,
                            username: e.target.value
                        }))}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        required
                        autoComplete="username"
                        disabled={isLoading}
                    />
                </div>

                {/* Mật khẩu */}
                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-app-text">
                        Nhập mật khẩu
                    </label>
                    
                    <div className="relative">
                        <input
                        type={showPassword?"text": "password"}
                        placeholder="Nhập mật khẩu của bạn"
                        value={loginInfor.password}
                        onChange={(e) => setLoginInfor((old)=>({...old, password: e.target.value}))}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 pr-16 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        required
                        autoComplete="current-password"
                        disabled={isLoading}
                        />

                        <button
                            type = "button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-app-muted hover:text-primary cursor-pointer"
                            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        >
                            {showPassword? <EyeOff size={20}/> :  <Eye size={20}/>}
                        </button>
                    </div>

                </div>

                {/* Thông báo lỗi */}
                {err && (
                    <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg p-3">
                        {err}
                    </div>
                )}

                {/* nút đăng nhập */}
                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-primary hover:bg-primary-hover text-white font-medium rounded-lg py-3 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isLoading? "Đang đăng nhập...":"Đăng nhập"}
                </button>
            </form>

            

            {/* chưa có tài khoản, đăng ký ngay */}
            <div className="mt-6 pt-5 border-t border-app-border text-center text-sm text-app-muted">
                Chưa có tài khoản?{" "}
                <Link to="/register" className="text-primary font-semibold hover:underline">
                Đăng ký ngay
                </Link>
            </div>
        </div>
    )
}

