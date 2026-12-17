import { Outlet } from "react-router-dom";
import { House, Cpu, Mic, Clock } from "lucide-react";


export function AuthLayout()
{
    return (
        <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white text-app-text">
            {/* 1. khu vực giới thiệu hệ thống */}
            <aside className="hidden lg:flex flex-col justify-between bg-sidebar text-white p-12 xl:p-16">

                <div className="flex items-center gap-3">

                    <div className="p-3 bg-white/10 rounded-lg">
                        <House size={28}/>
                    </div>

                    <div>
                        <h1 className="text-xl font-semibold">Smart Home</h1>
                        <p className="text-xs text-sidebar-muted">MANAGEMENT SYSTEM</p>
                    </div>

                </div>

                <div className="max-w-lg">

                    <p className="text-xs font-medium tracking-widest text-sidebar-accent mb-5">
                        SMART HOME SYSTEM
                    </p>

                    <h2 className="text-4xl xl:text-5xl font-semibold leading-tight">
                        Quản lý ngôi nhà của bạn một cách thông minh.
                    </h2>

                    <p className="mt-6 text-base leading-relaxed text-sidebar-muted">
                        Kết nối, quản lý và điều khiển các thiết bị trong nhà bằng ngôn ngữ tự nhiên.
                    </p>

                    <div className="mt-10 space-y-6">

                        <div className="flex items-center gap-4">
                            <Cpu size={22} className="text-sidebar-accent"/>
                            <span>Quản lý thiết bị và vi điều khiển</span>
                        </div>

                        <div className="flex items-center gap-4">
                            <Mic size={22} className="text-sidebar-accent"/>
                            <span>Điều khiển bằng văn bản và giọng nói</span>
                        </div>

                        <div className="flex items-center gap-4">
                            <Clock size={22} className="text-sidebar-accent"/>
                            <span>Thiết lập lịch điều khiển tự động</span>
                        </div>

                    </div>

                </div>

                <footer className="text-xs text-sidebar-muted">
                    Smart Home Management System
                </footer>

            </aside>

            {/* 2. Khu vực đăng nhập và đăng ký */}
            <main className="flex flex-col items-center justify-center min-h-screen px-6 py-12">

                {/* Thương hiệu trên điện thoại */}
                <div className="flex items-center gap-3 mb-10 lg:hidden">

                    <div className="bg-primary-light text-primary p-3 rounded-lg">
                        <House size={26}/>
                    </div>

                    <h1 className="text-xl font-semibold">Smart Home</h1>

                </div>

                {/* Nội dung LoginPage hoặc RegisterPage */}
                <div className="w-full max-w-[400px]">
                    <Outlet/>
                </div>

                <footer className="mt-12 text-xs text-app-muted">
                    Smart Home System
                </footer>

            </main>

        </div>
    );
}