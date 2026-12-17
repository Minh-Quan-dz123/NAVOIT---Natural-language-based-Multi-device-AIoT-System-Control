import { useState } from "react";


// 1. POST /auth/register
// Request Body:
// {
//     username: string;
//     password: string;
//     phone?: string;
// }

// Response (201 Created):
// {
//     id: number;
//     username: string;
//     phone: string | null;
//     role: "user" | "admin";
// }

// export interface RegisterInfor
// {
//     username: string;
//     password: string;
//     phone?: string;
// }

// export async function callRegister (infor: RegisterInfor)
// {
//     if(infor.username.trim().length < 2 || infor.password.length < 8) 
//     {
//         throw new TypeError("thông tin đăng ký phải đủ mạnh");
//     }

//     const response = await axios.post("http://localhost:3000/auth/register", infor);
//     return response.data;
// }
// server ko trả về token

import { callRegister } from "../../5_apis/auth";
import type { RegisterInfor } from "../../5_apis/auth";
import { CircleCheck, Eye, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";

export function RegisterPage()
{
    // 1 thông tin nhập
    const [registerInfor,setRegisterInfor] = useState<RegisterInfor>({username: "", password: ""});

    // 2. khác
    const [err, setErr] = useState("");
    const [isLoading, setIsloading] = useState(false);
    const [successful, setSuccessful] = useState("");
    const [showPassword, setShowPassword] = useState(false);



    async function handleRegisterButton()
    {
        if(isLoading) return;
        setSuccessful("");
        try
        {   
            setIsloading(true);
            setErr("");
            
            const resData = await callRegister({
                ...registerInfor,
                phone: registerInfor.phone?.trim() || undefined
            });
            if(resData == null ) 
            { 
                setErr("Server phản hồi về rỗng");
                return;
            }

            // thành công ko tự về quay sang trang đăng nhập
            // mà hiển thị thông báo thành công và nút  về trang đăng nhập
            setSuccessful("Đăng ký thành công");
        }
        catch (error)
        {
            setSuccessful("")
            if(error instanceof Error)
                setErr(error.message);
            else
                setErr("Đăng ký thất bại");
        }
        finally{
            setIsloading(false);
        }
    }

    if(successful!="")
    {
        return (
            <div className="w-full text-center">
                {/* dấu tích*/}
                <div className="flex justify-center mb-4">
                    <CircleCheck size={56} className="text-primary" />
                </div>
                {/* đăng ký thành công */}
                <h2 className="text-2xl font-semibold text-app-text">
                    {successful}
                </h2>
                {/* bạn đã tạo tài khoản thành công */}
                <p className="mt-3 text-sm text-app-muted">
                    Tài khoản của bạn đã được tạo thành công.
                </p>

                {/* button dạng link về trang đăng nhập */}
                <Link to="/login" className="block mt-6 w-full bg-primary hover:bg-primary-hover text-white font-medium rounded-lg py-3 transition-colors">
                    Về trang đăng nhập
                </Link>
            </div>
        );
    }


    return (
        <div className="w-full">
            {/* 1. Tiêu đề */}
            <div className="mb-8">

                <p className="text-xs font-semibold tracking-widest text-primary mb-3">
                    TÀI KHOẢN MỚI
                </p>

                <h1 className="text-3xl font-semibold tracking-tight text-app-text">
                    Tạo tài khoản
                </h1>

                <p className="mt-3 text-sm text-app-muted">
                    Đăng ký tài khoản để bắt đầu sử dụng hệ thống Smart Home.
                </p>

            </div>

            {/* 2. Điền thông tin */}
            <form className="flex flex-col gap-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    handleRegisterButton();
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
                        value={registerInfor.username}
                        onChange={(e) => setRegisterInfor(old => ({
                            ...old,
                            username: e.target.value
                        }))}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        required
                        autoComplete="username"
                        disabled={isLoading}
                    />
                </div>

                {/* phone */}
                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-app-text">
                        Số điện thoại
                    </label>

                    <input
                        type="tel"
                        placeholder="Số điện thoại"
                        value={registerInfor.phone??""}
                        onChange={(e) => setRegisterInfor(old => ({
                            ...old,
                            phone: e.target.value
                        }))}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        autoComplete="tel"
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
                        value={registerInfor.password}
                        onChange={(e) => setRegisterInfor((old)=>({...old, password: e.target.value}))}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 pr-16 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        required
                        autoComplete="new-password"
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

                {/* nút đăng ký */}
                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-primary hover:bg-primary-hover text-white font-medium rounded-lg py-3 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isLoading? "Đang đăng ký...":"Đăng ký"}
                </button>
            </form>

            {/* Bạn đã có tài khoản */}
            <div className="mt-6 pt-5 border-t border-app-border text-center text-sm text-app-muted">
                Đã có tài khoản?{" "}
                <Link to="/login" className="text-primary font-semibold hover:underline">
                    Đăng nhập ngay
                </Link>
            </div>
        
        </div>
    )
}

