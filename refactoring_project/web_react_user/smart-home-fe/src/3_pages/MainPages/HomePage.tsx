import { useContext } from "react";
import { AuthContext } from "../../1_context/AuthProvider";
import { NavLink } from "react-router-dom";
import { Lightbulb, Cpu, Link2, Unlink, Clock, ArrowRight, House } from "lucide-react";

export function HomePage()
{
    // trang chỉ xem, ko sửa gì
    // 1. hiển thị thông tin user như tên
    // 2. tổng số thiết bị, tổng số thiết bị đã liên kết, chưa liên kết
    // tổng số vi điều khiển
    
    // 3. table danh sách thiết bị gồm id, tên, loại, gpio, pending, có lịch ko, tag
    
    // 4. đồng thời hỗ trợ các nút như quản lý thiết bị, quản lý vi điều khiển

    const authContext = useContext(AuthContext);
    // ko cần tự viết logic render lại vì AuthProvider tự render các con khi AuthContext thay đổi

    if(authContext==null || authContext.authInfor == null || authContext.authInfor.userCatalog == null)
    {
        return(
            // thông báo chưa có bất kì thông tin gì
            <div className="bg-white border border-app-border rounded-lg p-10 text-center text-app-muted">
                Chưa có thông tin tài khoản.
            </div>
        );
    }
    // oke hết thì lấy thông tin ra
    const user = authContext.authInfor.userCatalog;
    const devices = authContext.authInfor.userCatalog.devices
    const mcus = authContext.authInfor.userCatalog.microcontrollers

    const totalDevices = devices.length;
    const totalMcus = mcus.length;

    const totalDevicesBinded = devices.filter((dev) => dev.bindingStatus == "binded").length;
    const totalDevicesUnBinded = devices.filter((dev) => dev.bindingStatus == "unbind").length;
    const totalDevicesPending = devices.filter((dev) => dev.bindingStatus == "pending").length;
    
    const statistics = [
        {
            name: "Tổng thiết bị",
            value: totalDevices,
            icon: Lightbulb,
            color: "text-primary",
            background: "bg-primary-light"
        },
        {
            name: "Vi điều khiển",
            value: totalMcus,
            icon: Cpu,
            color: "text-primary",
            background: "bg-primary-light"
        },
        {
            name: "Đã liên kết",
            value: totalDevicesBinded,
            icon: Link2,
            color: "text-primary",
            background: "bg-primary-light"
        },
        {
            name: "Chưa liên kết",
            value: totalDevicesUnBinded,
            icon: Unlink,
            color: "text-gray-500",
            background: "bg-gray-100"
        },
        {
            name: "Đang xử lý",
            value: totalDevicesPending,
            icon: Clock,
            color: "text-orange-600",
            background: "bg-orange-50"
        }
    ];
    return (
        <div className="space-y-6 text-app-text">
            {/* 1. khu vực hiển thị thông tin */}
            <div className="relative overflow-hidden bg-sidebar rounded-lg p-6 sm:p-8 text-white">

                <House size={190} strokeWidth={0.8} className="absolute right-8 -bottom-10 text-white/5 pointer-events-none"/>

                <div className="relative">

                    <p className="text-xs font-medium tracking-widest text-sidebar-accent">
                        SMART HOME DASHBOARD
                    </p>

                    <h1 className="mt-4 text-2xl sm:text-3xl font-semibold">
                        Xin chào, {user.username}
                    </h1>

                    <p className="mt-3 text-sm text-sidebar-muted">
                        Quản lý thiết bị và theo dõi trạng thái hệ thống của bạn.
                    </p>

                    <div className="flex flex-wrap gap-3 mt-6">

                        <NavLink to="/device" className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-primary hover:bg-primary-hover text-white font-medium">
                            <Lightbulb size={18}/>
                            Quản lý thiết bị
                            <ArrowRight size={16}/>
                        </NavLink>

                        <NavLink to="/microcontroller" className="flex items-center gap-2 px-4 py-2.5 rounded-md border border-white/20 hover:bg-white/10 text-white font-medium">
                            <Cpu size={18}/>
                            Vi điều khiển
                        </NavLink>

                    </div>

                </div>

            </div>

            {/* 2. khu vực hiển thị thông tin tổng quan về device (giống thống kê) */}
            <section className="space-y-4">
                <div>
                    <h2 className="text-lg font-semibold">Tổng quan hệ thống</h2>

                    <p className="mt-1 text-sm text-app-muted">
                        Thống kê tài nguyên trong tài khoản của bạn.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">

                    {statistics.map(item => (
                        <div key={item.name} className="bg-white border border-app-border rounded-lg p-5">

                            <div className="flex items-center justify-between gap-2">

                                <p className="text-sm font-medium text-app-muted">
                                    {item.name}
                                </p>

                                <div className={`shrink-0 p-2.5 rounded-md ${item.color} ${item.background}`}>
                                    <item.icon size={20}/>
                                </div>

                            </div>

                            <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">
                                {item.value}
                            </p>

                        </div>
                    ))}

                </div>

            </section>

            {/* 3. khu vực thông tin device */}
            <div className="bg-white border border-app-border rounded-lg overflow-hidden">
                {/* Tiêu đề và nút Navlink*/}
                <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-app-border">
                    <h2 className="text-lg font-semibold">
                        Danh sách thiết bị
                    </h2>

                    <NavLink to="/device" className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-hover">
                        Quản lý thiết bị
                        <ArrowRight size={18} />
                    </NavLink>

                </div>

                {/* nếu số lượng thiết bị = 0 thì trả về p */}
                {totalDevices === 0 && (
                    <div className="flex flex-col items-center gap-3 p-10 text-app-muted">
                        <Lightbulb size={40} className="text-gray-300" />

                        <p>Bạn chưa có thiết bị nào.</p>

                        <NavLink to="/device" className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary-hover">
                            Quản lý thiết bị
                        </NavLink>
                    </div>
                )}

                {/* còn nếu có thì trả về table */}
                {totalDevices > 0 && (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-app-bg text-gray-600 whitespace-nowrap">
                                <tr>
                                    <th className="px-5 py-4 font-semibold">ID</th>
                                    <th className="px-5 py-4 font-semibold">Tên thiết bị</th>
                                    <th className="px-5 py-4 font-semibold">Loại thiết bị</th>
                                    <th className="px-5 py-4 font-semibold">MCU ID</th>
                                    <th className="px-5 py-4 font-semibold">GPIO</th>
                                    <th className="px-5 py-4 font-semibold">Liên kết</th>
                                    <th className="px-5 py-4 font-semibold">Lịch</th>
                                    <th className="px-5 py-4 font-semibold">Tags</th>
                                </tr>
                            </thead>

                            <tbody>
                                {devices.map(dev => (
                                    <tr key={dev.id} className="border-t border-app-border hover:bg-app-bg">
                                        {/* ID */}
                                        <td className="px-5 py-4 text-app-muted">
                                            #{dev.id}
                                        </td>

                                        {/* Tên thiết bị */}
                                        <td className="px-5 py-4 font-medium whitespace-nowrap">
                                            {dev.deviceName || "Chưa đặt tên"}
                                        </td>

                                        {/* Loại thiết bị */}
                                        <td className="px-5 py-4 whitespace-nowrap">
                                            {dev.deviceType.typeName}
                                        </td>

                                        {/* Vi điều khiển */}
                                        <td className="px-5 py-4">
                                            {dev.microcontrollerId ?? "—"}
                                        </td>

                                        {/* GPIO */}
                                        <td className="px-5 py-4">
                                            {dev.gpio ?? "—"}
                                        </td>

                                        <td className="px-5 py-4 whitespace-nowrap">
                                            {dev.bindingStatus === "binded" && (
                                                <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-medium">
                                                    Đã liên kết
                                                </span>
                                            )}

                                            {dev.bindingStatus === "unbind" && (
                                                <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-medium">
                                                    Chưa liên kết
                                                </span>
                                            )}

                                            {dev.bindingStatus === "pending" && (
                                                <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-medium">
                                                    Đang xử lý
                                                </span>
                                            )}
                                        </td>

                                        {/* Trạng thái lịch */}
                                        <td className="px-5 py-4 whitespace-nowrap">

                                            {dev.schedule !== null && (
                                                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-medium">
                                                    Có lịch
                                                </span>
                                            )}

                                            {dev.schedule === null && (
                                                <span className="text-gray-400">Không có</span>
                                            )}

                                        </td>

                                        {/* Danh sách Tags */}
                                        <td className="px-5 py-4 min-w-48">
                                            <div className="flex flex-wrap gap-1.5">

                                                {dev.tagGroups.map(group => (
                                                    group.tags.map(tag => (
                                                        <span key={`${group.id}-${tag.id}`} className="px-2 py-1 rounded-md bg-primary-light text-primary-hover text-xs">
                                                            {tag.value}
                                                        </span>
                                                    ))
                                                ))}

                                                {dev.tagGroups.every(group => group.tags.length === 0) && (
                                                    <span className="text-gray-400">Không có</span>
                                                )}

                                            </div>
                                        </td>


                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>)}
            </div>


            {/* 4.  vào các chức năng quản lý*/}
            <div className="space-y-4">

                <h2 className="text-xl font-semibold">
                    Chức năng quản lý
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                    {/* 4.1 Quản lý thiết bị */}
                    <NavLink to="/device" className="flex items-center gap-4 bg-white border border-app-border rounded-lg p-5 hover:border-primary hover:bg-primary-light">

                        <div className="p-3 rounded-lg bg-primary-light text-primary">
                            <Lightbulb size={28} />
                        </div>

                        <div className="flex-1">
                            <h3 className="text-lg font-semibold">Quản lý thiết bị</h3>

                            <p className="mt-1 text-sm text-app-muted">
                                Tạo, chỉnh sửa, liên kết và điều khiển thiết bị.
                            </p>
                        </div>

                        <ArrowRight size={22} className="text-primary" />

                    </NavLink>

                    {/* 4.2. uản lý vi điều khiển */}
                    <NavLink to="/microcontroller" className="flex items-center gap-4 bg-white border border-app-border rounded-lg p-5 hover:border-primary hover:bg-primary-light">

                        <div className="p-3 rounded-lg bg-primary-light text-primary">
                            <Cpu size={28} />
                        </div>

                        <div className="flex-1">
                            <h3 className="text-lg font-semibold">Quản lý vi điều khiển</h3>

                            <p className="mt-1 text-sm text-app-muted">
                                Xem thông tin và quản lý các vi điều khiển.
                            </p>
                        </div>

                        <ArrowRight size={22} className="text-primary" />

                    </NavLink>

                </div>
            </div>

        </div>
    );
}