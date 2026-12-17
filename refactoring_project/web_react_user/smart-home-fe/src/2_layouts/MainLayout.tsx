// nhiệm vụ là gọi ra các component khác thôi , component này xây sẵn Sidaber và header 
// riêng sidebar thì có logic đóng mở
// Sidebar sẽ hoạt động như sau:
//  ở header có button mở sidebar, khi bấm vào thì state mở sidebar = true, và trả về 
// vị trí cũ cho sidebar (user sẽ thấy nó đang hiện lên), đồng thời lớp overlay được tạo lại. 
// khi bấm ở overlay, thì sidabar lại di chuyển ra ngoài và overlay bị xóa

import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useState, useContext} from "react";
import { Menu, X, House, Lightbulb, Cpu, User } from "lucide-react";

import { AuthContext } from "../1_context/AuthProvider";
import { ChatbotWidget } from "../4_component/Chatbot/ChatbotWidget";

export function MainLayout()
{
    const authContext = useContext(AuthContext);
    const username = authContext?.authInfor?.userCatalog?.username || "User";

    const [isOpenningSideBar, setIsOpenningSideBar] = useState(true);

    // Lấy đường dẫn hiện tại
    const location = useLocation();

    // Xác định tiêu đề của Page hiện tại
    const pageTitles: Record<string, string> = {
        "/home": "Trang chủ",
        "/device": "Quản lý thiết bị",
        "/microcontroller": "Quản lý vi điều khiển",
        "/account": "Quản lý tài khoản"
    };
    const pageTitle = pageTitles[location.pathname] ?? "Smart Home";

    return (
        // Khung chứa toàn bộ
        <div className="flex h-screen w-full overflow-hidden bg-app-bg text-app-text">
            {/* 1. Lớp overlay */}
            {isOpenningSideBar && (<div className="fixed inset-0 z-40 bg-black/40"
                onClick={() => (setIsOpenningSideBar(false))}
            />)}


            {/* 2. sidebar có z cao hơn overlay */}
            <aside className= {`fixed top-0 left-0 z-50 h-full w-64 bg-sidebar text-white 
            transition-transform duration-200 ${isOpenningSideBar ? "translate-x-0" : "-translate-x-full"}`}
            >
                <h1 className="text-xl font-bold text-sidebar-accent">
                    Smart Home
                </h1>
                <button className="p-2 rounded-lg hover:bg-white/10" onClick={() => setIsOpenningSideBar(false)}>
                    <X size={22} />
                </button>

                {/* Menu điều hướng */}
                <nav className="flex flex-col gap-2 p-4">
                    {/* Trang chủ */}
                    <NavLink
                        to="/home"
                        onClick={() => setIsOpenningSideBar(false)}
                        className={({isActive}) => `flex items-center gap-3 px-4 py-3 rounded-lg font-medium ${isActive ? "bg-sidebar-active text-white border-sidebar-accent" : "text-sidebar-muted hover:bg-white/5 border-transparent"}`}
                    >
                        <House size={20} />
                        Trang chủ
                    </NavLink>

                    {/* Quản lý thiết bị */}
                    <NavLink
                        to="/device"
                        onClick={() => setIsOpenningSideBar(false)}
                        className={({isActive}) => `flex items-center gap-3 px-4 py-3 rounded-lg font-medium ${isActive ? "bg-sidebar-active text-white border-sidebar-accent" : "text-sidebar-muted hover:bg-white/5 border-transparent"}`}
                    >
                        <Lightbulb size={20} />
                        Thiết bị
                    </NavLink>

                    {/* Quản lý vi điều khiển */}
                    <NavLink
                        to="/microcontroller"
                        onClick={() => setIsOpenningSideBar(false)}
                        className={({isActive}) => `flex items-center gap-3 px-4 py-3 rounded-lg font-medium ${isActive ? "bg-sidebar-active text-white border-sidebar-accent" : "text-sidebar-muted hover:bg-white/5 border-transparent"}`}
                    >
                        <Cpu size={20} />
                        Vi điều khiển
                    </NavLink>

                    {/* Quản lý tài khoản */}
                    <NavLink
                        to="/account"
                        onClick={() => setIsOpenningSideBar(false)}
                        className={({isActive}) => `flex items-center gap-3 px-4 py-3 rounded-lg font-medium ${isActive ? "bg-sidebar-active text-white border-sidebar-accent" : "text-sidebar-muted hover:bg-white/5 border-transparent"}`}
                    >
                        <User size={20} />
                        Tài khoản
                    </NavLink>
                </nav>
            </aside>

            {/* 3. Khu vực chính */}
            <div className="flex flex-col w-full min-w-0">
                {/* 3.1 header */}
                <header className="flex items-center h-16 shrink-0 px-6 gap-4 bg-white border-b border-app-border">
                    <button  className="p-2 rounded-lg hover:bg-app-border"
                    onClick={()=>(setIsOpenningSideBar(true))}
                    >
                        <Menu size={24} />
                    </button>
                    
                    {/* tiêu đề page hiện tại */}
                    <p className="flex-1 text-lg font-semibold">
                        {pageTitle}
                    </p>

                    {/* avatar */}
                    <NavLink to="/account" className="flex items-center gap-3 rounded-lg p-2 hover:bg-app-bg">

                        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary text-white font-semibold text-lg">
                            {username.charAt(0).toUpperCase()}
                        </div>

                        <div className="flex flex-col">
                            <span className="text-sm font-semibold">{username}</span>
                            <span className="text-xs text-app-muted">Tài khoản của tôi</span>
                        </div>

                    </NavLink>
                </header>

                {/* 3.2 page */}
                <main className="flex-1 min-h-0 overflow-y-auto p-6">
                    <Outlet/>
                </main>

            </div>

            {/* 4. Chatbot */}
            <ChatbotWidget/>

        </div>
    )
}