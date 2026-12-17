import { useState, useContext } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Menu, X, House, Users, Lightbulb, Cpu, Layers, User, LogOut } from "lucide-react";

import { AuthContext } from "../1_context/AuthProvider";

export function AdminLayout()
{
    const authContext = useContext(AuthContext);
    const username = authContext?.authInfor?.userCatalog?.username ?? "Admin";

    const [isOpeningSidebar, setIsOpeningSidebar] = useState(false);

    const menuItems = [
        {path: "/admin/home", name: "Tổng quan", icon: House},
        {path: "/admin/user", name: "Người dùng", icon: Users},
        {path: "/admin/devicetype", name: "Loại thiết bị", icon: Lightbulb},
        {path: "/admin/microcontrollertype", name: "Loại vi điều khiển", icon: Layers},
        {path: "/admin/microcontroller", name: "Vi điều khiển", icon: Cpu},
        {path: "/admin/account", name: "Tài khoản", icon: User}
    ];

    function handleLogout()
    {
        sessionStorage.removeItem("access_token");
        authContext?.setAuthInfor(null);
    }

    return (
        <div className="flex h-screen w-full overflow-hidden bg-app-bg text-app-text">

            {/* 1. Overlay trên màn hình nhỏ */}
            {isOpeningSidebar && (
                <div className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                    onClick={() => setIsOpeningSidebar(false)}
                />
            )}

            {/* 2. Sidebar */}
            <aside className={`fixed lg:static top-0 left-0 z-50 h-full w-64 shrink-0 bg-sidebar text-white flex flex-col transition-transform duration-200 lg:translate-x-0 ${isOpeningSidebar ? "translate-x-0" : "-translate-x-full"}`}>

                <div className="flex items-center justify-between h-16 px-5 border-b border-white/10">
                    <h1 className="text-lg font-bold text-sidebar-accent">
                        Smart Home Admin
                    </h1>

                    <button className="p-2 lg:hidden" onClick={() => setIsOpeningSidebar(false)}>
                        <X size={22}/>
                    </button>
                </div>

                {/* Menu */}
                <nav className="flex flex-col gap-2 p-4 flex-1 overflow-y-auto">

                    {menuItems.map(item => (
                        <NavLink key={item.path}
                            to={item.path}
                            onClick={() => setIsOpeningSidebar(false)}
                            className={({isActive}) => `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium ${isActive ? "bg-sidebar-active text-white border-sidebar-accent" : "text-sidebar-muted hover:bg-white/5 border-transparent"}`}
                        >
                            <item.icon size={20}/>
                            {item.name}
                        </NavLink>
                    ))}

                </nav>

                {/* Đăng xuất */}
                <div className="p-4 border-t border-white/10">

                    <button className="flex items-center gap-3 w-full p-3 rounded-lg hover:bg-white/10 text-red-300"
                        onClick={handleLogout}
                    >
                        <LogOut size={20}/>
                        Đăng xuất
                    </button>

                </div>

            </aside>

            {/* 3. Khu vực chính */}
            <div className="flex flex-col flex-1 min-w-0">

                {/* Header */}
                <header className="flex items-center gap-4 h-16 shrink-0 px-6 bg-white border-b border-app-border">

                    <button className="p-2 rounded-lg hover:bg-gray-100 lg:hidden"
                        onClick={() => setIsOpeningSidebar(true)}
                    >
                        <Menu size={24}/>
                    </button>

                    <p className="flex-1 font-semibold text-lg">
                        Quản trị hệ thống
                    </p>

                    <NavLink to="/admin/account" className="flex items-center gap-3">

                        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary text-white font-semibold">
                            {username.charAt(0).toUpperCase()}
                        </div>

                        <div className="hidden sm:block">
                            <p className="font-semibold text-sm">{username}</p>
                            <p className="text-xs text-app-muted">Quản trị viên</p>
                        </div>

                    </NavLink>

                </header>

                {/* Page */}
                <main className="flex-1 min-h-0 overflow-y-auto p-6">
                    <Outlet/>
                </main>

            </div>

        </div>
    );
}