import { useContext, useState } from "react";
import { AuthContext } from "../../1_context/AuthProvider";
import { Cpu, Lightbulb, Link2, Unlink, Clock, RefreshCw, Calendar, Search } from "lucide-react";
import { callBindDevice, callUnbindDevice, callSyncDevices, callSyncSchedules } from "../../5_apis/sync";

export function MicrocontrollerPage()
{
    //  gồm 5 khu vực:
    // 1. Header: Giới thiệu và nút tải lại dữ liệu.
    // 2. Thống kê: Tổng số MCU, số thiết bị đã liên kết, chưa liên kết và đang pending.
    // 3. Danh sách MCU: Hiển thị ID, MAC Address, loại MCU, số thiết bị; bấm vào một hàng để chọn.
    // 4. Thông tin MCU đang chọn: Thông tin chi tiết, nút đồng bộ thiết bị, đồng bộ lịch và bảng thiết bị thuộc MCU, kèm nút hủy liên kết.
    // 5. Liên kết thiết bị: Chọn một thiết bị chưa liên kết, nhập GPIO và xác nhận liên kết.
    
    // 1. State tìm kiếm MCU
    const [textSearch, setTextSearch] = useState("");

    // 2. MCU đang được chọn
    const [selectedMicrocontrollerId, setSelectedMicrocontrollerId] = useState<number|null>(null);

    // 3. Thông tin thiết bị cần liên kết
    const [deviceId, setDeviceId] = useState<number>(0);
    const [gpio, setGpio] = useState<string>("");

    // 4. State xử lý API
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // 5. Lấy thông tin từ AuthContext
    const authContext = useContext(AuthContext);
    const access_token = authContext?.authInfor?.access_token;

    if(authContext == null || authContext.authInfor == null || authContext.authInfor.userCatalog == null || !access_token)
    {
        return (
            <div className="bg-white border border-app-border rounded-lg p-10 text-center text-app-muted">
                Chưa có thông tin tài khoản.
            </div>
        );
    }

    // 6. Lấy danh sách MCU và Device
    const microcontrollers = authContext.authInfor.userCatalog.microcontrollers ?? [];
    const devices = authContext.authInfor.userCatalog.devices ?? [];

    // 7. MCU đang được chọn
    const microcontrollerSelected = microcontrollers.find(mcu => mcu.id === selectedMicrocontrollerId) ?? null;

    // 8. Danh sách thiết bị thuộc MCU đang được chọn
    const devicesOfMicrocontroller = devices.filter(dev =>
    {
        return microcontrollerSelected != null && dev.microcontrollerId === microcontrollerSelected.id;
    });

    // 9. Danh sách thiết bị chưa liên kết
    // Chỉ những thiết bị này mới được phép liên kết với MCU
    const unbindDevices = devices.filter(dev =>
    {
        return dev.bindingStatus === "unbind" && dev.microcontrollerId == null && dev.gpio == null;
    });

    // 10. Danh sách MCU hiển thị trong bảng sau khi tìm kiếm
    const microcontrollersInTable = microcontrollers.filter(mcu =>
    {
        const text = textSearch.trim().toLowerCase();

        const matchId = String(mcu.id).includes(text);
        const matchMac = mcu.macAddress.toLowerCase().includes(text);
        const matchType = mcu.microcontrollerType.typeName.toLowerCase().includes(text);

        return matchId || matchMac || matchType;
    });

    // 11. Thống kê
    const totalMicrocontrollers = microcontrollers.length;
    const totalDevicesBinded = devices.filter(dev => dev.bindingStatus === "binded").length;
    const totalDevicesUnbind = devices.filter(dev => dev.bindingStatus === "unbind").length;
    const totalDevicesPending = devices.filter(dev => dev.bindingStatus === "pending").length;

    // 12. Hàm chọn MCU
    function handleSelectMicrocontroller(id: number)
    {
        if(isLoading) return;

        setSelectedMicrocontrollerId(id);
        setDeviceId(0);
        setGpio("");
        setError("");
        setMessage("");
    }

    // 13. Hàm tải lại Catalog
    async function handleRefreshCatalog()
    {
        if(isLoading) return;

        setIsLoading(true);
        setError("");
        setMessage("");

        try
        {
            await authContext?.refreshCatalog();
            setMessage("Đã cập nhật dữ liệu.");
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể tải lại dữ liệu.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 14. Hàm liên kết thiết bị với MCU
    async function handleBindDevice()
    {
        if(!access_token || !microcontrollerSelected || isLoading) return;

        // Kiểm tra thiết bị
        const device = unbindDevices.find(dev => dev.id === deviceId);

        if(!device)
        {
            setError("Vui lòng chọn một thiết bị chưa liên kết.");
            return;
        }

        // Kiểm tra GPIO
        if(!gpio.trim())
        {
            setError("Vui lòng nhập GPIO.");
            return;
        }

        const gpioNumber = Number(gpio);

        if(!Number.isInteger(gpioNumber) || gpioNumber < 0)
        {
            setError("GPIO không hợp lệ.");
            return;
        }

        // Kiểm tra GPIO đã được sử dụng chưa
        const gpioIsUsed = devicesOfMicrocontroller.some(dev => dev.gpio === gpioNumber);

        if(gpioIsUsed)
        {
            setError("GPIO này đã được sử dụng trên vi điều khiển.");
            return;
        }

        setIsLoading(true);
        setError("");
        setMessage("");

        try
        {
            await callBindDevice(microcontrollerSelected.id, {
                deviceId: deviceId,
                gpio: gpioNumber
            }, access_token);

            setDeviceId(0);
            setGpio("");

            setMessage("Đã gửi yêu cầu liên kết thiết bị.");

            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setError("Đã gửi yêu cầu liên kết nhưng chưa thể tải lại dữ liệu.");
            }
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể gửi yêu cầu liên kết thiết bị.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 15. Hàm hủy liên kết thiết bị khỏi MCU
    async function handleUnbindDevice(id: number)
    {
        if(!access_token || !microcontrollerSelected || isLoading) return;

        const device = devicesOfMicrocontroller.find(dev => dev.id === id);

        if(!device || device.bindingStatus !== "binded" || device.gpio == null)
        {
            setError("Thiết bị không ở trạng thái cho phép hủy liên kết.");
            return;
        }

        // Xác nhận trước khi hủy liên kết
        const confirm = window.confirm(`Bạn có chắc chắn muốn hủy liên kết thiết bị #${device.id} không?`);

        if(!confirm) return;

        setIsLoading(true);
        setError("");
        setMessage("");

        try
        {
            await callUnbindDevice(microcontrollerSelected.id, {
                deviceId: device.id,
                gpio: device.gpio
            }, access_token);

            setMessage("Đã gửi yêu cầu hủy liên kết thiết bị.");

            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setError("Đã gửi yêu cầu hủy liên kết nhưng chưa thể tải lại dữ liệu.");
            }
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể gửi yêu cầu hủy liên kết thiết bị.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 16. Đồng bộ thiết bị
    async function handleSyncDevices()
    {
        if(!access_token || !microcontrollerSelected || isLoading) return;

        setIsLoading(true);
        setError("");
        setMessage("");

        try
        {
            await callSyncDevices(microcontrollerSelected.id, access_token);

            setMessage("Đã gửi yêu cầu đồng bộ thiết bị.");

            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setError("Đã gửi yêu cầu đồng bộ nhưng chưa thể tải lại dữ liệu.");
            }
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể gửi yêu cầu đồng bộ thiết bị.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 17. Đồng bộ lịch điều khiển
    async function handleSyncSchedules()
    {
        if(!access_token || !microcontrollerSelected || isLoading) return;

        setIsLoading(true);
        setError("");
        setMessage("");

        try
        {
            await callSyncSchedules(microcontrollerSelected.id, access_token);

            setMessage("Đã gửi yêu cầu đồng bộ lịch điều khiển.");

            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setError("Đã gửi yêu cầu đồng bộ lịch nhưng chưa thể tải lại dữ liệu.");
            }
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể gửi yêu cầu đồng bộ lịch điều khiển.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    return (
        <div className="space-y-6 text-app-text">

            {/* 1. Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">

                <div>
                    <h1 className="text-2xl font-semibold">Quản lý vi điều khiển</h1>

                    <p className="mt-2 text-app-muted">
                        Quản lý vi điều khiển và liên kết các thiết bị trong hệ thống Smart Home.
                    </p>
                </div>

                <button
                    className="flex items-center gap-2 bg-primary hover:bg-primary-hover text-white px-4 py-3 rounded-lg font-medium disabled:opacity-50"
                    disabled={isLoading}
                    onClick={handleRefreshCatalog}
                >
                    <RefreshCw size={18} />
                    Tải lại dữ liệu
                </button>

            </div>

            {/* Thông báo lỗi */}
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 rounded-lg p-4">
                    {error}
                </div>
            )}

            {/* Thông báo gửi yêu cầu */}
            {message && (
                <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-4">
                    {message}
                </div>
            )}

            {/* Thông báo đang xử lý */}
            {isLoading && (
                <div className="text-sm text-app-muted">
                    Đang xử lý yêu cầu...
                </div>
            )}

            {/* 2. Thống kê */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

                {/* Tổng số MCU */}
                <div className="bg-white border border-app-border rounded-lg p-5">

                    <div className="flex items-center justify-between">
                        <p className="text-app-muted">Tổng vi điều khiển</p>
                        <Cpu size={24} className="text-primary" />
                    </div>

                    <p className="mt-3 text-3xl font-semibold">
                        {totalMicrocontrollers}
                    </p>

                </div>

                {/* Thiết bị đã liên kết */}
                <div className="bg-white border border-app-border rounded-lg p-5">

                    <div className="flex items-center justify-between">
                        <p className="text-app-muted">Thiết bị đã liên kết</p>
                        <Link2 size={24} className="text-primary" />
                    </div>

                    <p className="mt-3 text-3xl font-semibold text-primary">
                        {totalDevicesBinded}
                    </p>

                </div>

                {/* Thiết bị chưa liên kết */}
                <div className="bg-white border border-app-border rounded-lg p-5">

                    <div className="flex items-center justify-between">
                        <p className="text-app-muted">Thiết bị chưa liên kết</p>
                        <Unlink size={24} className="text-app-muted" />
                    </div>

                    <p className="mt-3 text-3xl font-semibold text-gray-600">
                        {totalDevicesUnbind}
                    </p>

                </div>

                {/* Thiết bị pending */}
                <div className="bg-white border border-app-border rounded-lg p-5">

                    <div className="flex items-center justify-between">
                        <p className="text-app-muted">Thiết bị đang xử lý</p>
                        <Clock size={24} className="text-orange-500" />
                    </div>

                    <p className="mt-3 text-3xl font-semibold text-orange-500">
                        {totalDevicesPending}
                    </p>

                </div>

            </div>

            {/* 3. Danh sách vi điều khiển */}
            <div className="bg-white border border-app-border rounded-lg">

                {/* 3.1. Header và thanh tìm kiếm */}
                <div className="p-5 border-b border-app-border space-y-4">

                    <h2 className="text-lg font-semibold">
                        Danh sách vi điều khiển
                    </h2>

                    <div className="flex items-center gap-3 border border-app-border rounded-lg px-3 py-2 focus-within:border-primary">

                        <Search size={20} className="text-gray-400" />

                        <input
                            className="w-full outline-none"
                            placeholder="Tìm theo ID, MAC Address hoặc loại vi điều khiển..."
                            value={textSearch}
                            onChange={e => setTextSearch(e.target.value)}
                        />

                    </div>

                </div>

                {/* 3.2. Nếu không tìm thấy MCU */}
                {microcontrollersInTable.length === 0 && (
                    <div className="flex flex-col items-center gap-3 p-10 text-app-muted">

                        <Cpu size={40} className="text-gray-300" />

                        <p>Không tìm thấy vi điều khiển nào.</p>

                    </div>
                )}

                {/* 3.3. Bảng danh sách MCU */}
                {microcontrollersInTable.length > 0 && (
                    <div className="overflow-x-auto">

                        <table className="w-full text-left text-sm">

                            <thead className="bg-app-bg text-gray-600 whitespace-nowrap">

                                <tr>
                                    <th className="px-5 py-4">ID</th>
                                    <th className="px-5 py-4">MAC Address</th>
                                    <th className="px-5 py-4">Loại MCU</th>
                                    <th className="px-5 py-4">Đã liên kết</th>
                                    <th className="px-5 py-4">Pending</th>
                                </tr>

                            </thead>

                            <tbody>

                                {microcontrollersInTable.map(mcu => (
                                    <tr
                                        key={mcu.id}
                                        className={`border-t border-app-border cursor-pointer ${selectedMicrocontrollerId === mcu.id ? "bg-primary-light" : "hover:bg-app-bg"}`}
                                        onClick={() => handleSelectMicrocontroller(mcu.id)}
                                    >

                                        <td className="px-5 py-4">
                                            #{mcu.id}
                                        </td>

                                        <td className="px-5 py-4 font-medium whitespace-nowrap">
                                            {mcu.macAddress}
                                        </td>

                                        <td className="px-5 py-4">
                                            {mcu.microcontrollerType.typeName}
                                        </td>

                                        <td className="px-5 py-4 text-primary font-medium">

                                            {devices.filter(dev => dev.microcontrollerId === mcu.id && dev.bindingStatus === "binded").length}

                                        </td>

                                        <td className="px-5 py-4 text-orange-500 font-medium">

                                            {devices.filter(dev => dev.microcontrollerId === mcu.id && dev.bindingStatus === "pending").length}

                                        </td>

                                    </tr>
                                ))}

                            </tbody>

                        </table>

                    </div>
                )}

                <div className="border-t border-app-border p-4 text-sm text-app-muted">
                    Hiển thị {microcontrollersInTable.length}/{totalMicrocontrollers} vi điều khiển
                </div>

            </div>

            {/* 4. Khu vực thông tin MCU đang được chọn */}
            <div className="bg-white border border-app-border rounded-lg">

                {/* 4.1. Header */}
                <header className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-app-border">

                    <h2 className="text-lg font-semibold">
                        Thông tin vi điều khiển {microcontrollerSelected && `#${microcontrollerSelected.id}`}
                    </h2>

                    {microcontrollerSelected && (
                        <div className="flex flex-wrap items-center gap-2">

                            {/* Đồng bộ thiết bị */}
                            <button
                                className="flex items-center gap-2 px-4 py-2 border border-primary text-primary rounded-lg hover:bg-primary-light disabled:opacity-50"
                                disabled={isLoading}
                                onClick={handleSyncDevices}
                            >
                                <RefreshCw size={16} />
                                Đồng bộ thiết bị
                            </button>

                            {/* Đồng bộ lịch */}
                            <button
                                className="flex items-center gap-2 px-4 py-2 border border-primary text-primary rounded-lg hover:bg-primary-light disabled:opacity-50"
                                disabled={isLoading}
                                onClick={handleSyncSchedules}
                            >
                                <Calendar size={16} />
                                Đồng bộ lịch
                            </button>

                        </div>
                    )}

                </header>

                {/* 4.2. Khi chưa chọn MCU */}
                {!microcontrollerSelected && (
                    <div className="flex flex-col items-center justify-center gap-3 p-12 text-app-muted">

                        <Cpu size={42} className="text-gray-300" />

                        <p>Chọn một vi điều khiển trong bảng phía trên để xem thông tin.</p>

                    </div>
                )}

                {/* 4.3. Thông tin MCU */}
                {microcontrollerSelected && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">

                        {/* Cột trái */}
                        <div className="space-y-5">

                            <div>
                                <p className="text-sm text-app-muted">ID vi điều khiển</p>
                                <p className="mt-1 font-medium">#{microcontrollerSelected.id}</p>
                            </div>

                            <div>
                                <p className="text-sm text-app-muted">MAC Address</p>
                                <p className="mt-1 font-medium">{microcontrollerSelected.macAddress}</p>
                            </div>

                            <div>
                                <p className="text-sm text-app-muted">Loại vi điều khiển</p>
                                <p className="mt-1 font-medium">
                                    {microcontrollerSelected.microcontrollerType.typeName}
                                </p>
                            </div>

                        </div>

                        {/* Cột phải */}
                        <div className="space-y-5">

                            <div>
                                <p className="text-sm text-app-muted">Ngày tạo</p>

                                <p className="mt-1 font-medium">
                                    {microcontrollerSelected.createAt ? new Date(microcontrollerSelected.createAt).toLocaleString("vi-VN") : "—"}
                                </p>
                            </div>

                            <div>
                                <p className="text-sm text-app-muted">Số thiết bị đã liên kết</p>

                                <p className="mt-1 font-medium text-primary">
                                    {devicesOfMicrocontroller.filter(dev => dev.bindingStatus === "binded").length}
                                </p>
                            </div>

                            <div>
                                <p className="text-sm text-app-muted">Số thiết bị đang pending</p>

                                <p className="mt-1 font-medium text-orange-500">
                                    {devicesOfMicrocontroller.filter(dev => dev.bindingStatus === "pending").length}
                                </p>
                            </div>

                        </div>

                    </div>
                )}

                {/* 4.4. Danh sách thiết bị thuộc MCU */}
                {microcontrollerSelected && (
                    <div className="border-t border-app-border">

                        <div className="flex items-center gap-2 p-5">

                            <Lightbulb size={20} className="text-primary" />

                            <h3 className="font-semibold">
                                Thiết bị thuộc vi điều khiển ({devicesOfMicrocontroller.length})
                            </h3>

                        </div>

                        {/* Không có thiết bị */}
                        {devicesOfMicrocontroller.length === 0 && (
                            <div className="p-10 text-center text-app-muted">
                                Vi điều khiển chưa có thiết bị nào.
                            </div>
                        )}

                        {/* Bảng thiết bị */}
                        {devicesOfMicrocontroller.length > 0 && (
                            <div className="overflow-x-auto">

                                <table className="w-full text-left text-sm">

                                    <thead className="bg-app-bg text-gray-600 whitespace-nowrap">

                                        <tr>
                                            <th className="px-5 py-4">ID</th>
                                            <th className="px-5 py-4">Tên thiết bị</th>
                                            <th className="px-5 py-4">Loại thiết bị</th>
                                            <th className="px-5 py-4">GPIO</th>
                                            <th className="px-5 py-4">Liên kết</th>
                                            <th className="px-5 py-4">Lịch</th>
                                            <th className="px-5 py-4">Thao tác</th>
                                        </tr>

                                    </thead>

                                    <tbody>

                                        {devicesOfMicrocontroller.map(dev => (
                                            <tr key={dev.id} className="border-t border-app-border hover:bg-app-bg">

                                                <td className="px-5 py-4">
                                                    #{dev.id}
                                                </td>

                                                <td className="px-5 py-4 font-medium whitespace-nowrap">
                                                    {dev.deviceName || "Chưa đặt tên"}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {dev.deviceType.typeName}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {dev.gpio ?? "—"}
                                                </td>

                                                {/* Trạng thái liên kết */}
                                                <td className="px-5 py-4 whitespace-nowrap">

                                                    {dev.bindingStatus === "binded" && (
                                                        <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs">
                                                            Đã liên kết
                                                        </span>
                                                    )}

                                                    {dev.bindingStatus === "unbind" && (
                                                        <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-xs">
                                                            Chưa liên kết
                                                        </span>
                                                    )}

                                                    {dev.bindingStatus === "pending" && (
                                                        <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs">
                                                            Đang xử lý
                                                        </span>
                                                    )}

                                                </td>

                                                {/* Lịch điều khiển */}
                                                <td className="px-5 py-4 whitespace-nowrap">

                                                    {dev.schedule != null && (
                                                        <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs">
                                                            Có lịch
                                                        </span>
                                                    )}

                                                    {dev.schedule == null && (
                                                        <span className="text-gray-400">
                                                            Không có
                                                        </span>
                                                    )}

                                                </td>

                                                {/* Nút hủy liên kết */}
                                                <td className="px-5 py-4 whitespace-nowrap">

                                                    <button
                                                        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed"
                                                        disabled={isLoading || dev.bindingStatus !== "binded" || dev.gpio == null}
                                                        onClick={() => handleUnbindDevice(dev.id)}
                                                    >
                                                        <Unlink size={16} />
                                                        Hủy liên kết
                                                    </button>

                                                </td>

                                            </tr>
                                        ))}

                                    </tbody>

                                </table>

                            </div>
                        )}

                    </div>
                )}

            </div>

            {/* 5. Khu vực liên kết thiết bị với MCU */}
            {microcontrollerSelected && (
                <div className="bg-white border border-app-border rounded-lg">

                    {/* 5.1. Header */}
                    <header className="p-5 border-b border-app-border">

                        <div className="flex items-center gap-2">

                            <Link2 size={22} className="text-primary" />

                            <h2 className="text-lg font-semibold">
                                Liên kết thiết bị với MCU #{microcontrollerSelected.id}
                            </h2>

                        </div>

                        <p className="mt-2 text-sm text-app-muted">
                            Chọn thiết bị chưa liên kết và GPIO tương ứng trên vi điều khiển.
                        </p>

                    </header>

                    {/* 5.2. Nếu không còn thiết bị chưa liên kết */}
                    {unbindDevices.length === 0 && (
                        <div className="p-10 text-center text-app-muted">
                            Không có thiết bị nào đủ điều kiện liên kết.
                        </div>
                    )}

                    {/* 5.3. Form liên kết */}
                    {unbindDevices.length > 0 && (
                        <div className="p-6 space-y-5">

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                                {/* Chọn thiết bị */}
                                <div>

                                    <label htmlFor="bindDeviceId" className="block text-sm font-medium mb-2">
                                        Thiết bị cần liên kết
                                    </label>

                                    <select
                                        id="bindDeviceId"
                                        className="w-full border border-app-border rounded-lg px-3 py-2.5 outline-none focus:border-primary"
                                        value={deviceId}
                                        disabled={isLoading}
                                        onChange={e => setDeviceId(Number(e.target.value))}
                                    >

                                        <option value={0}>
                                            Chọn thiết bị
                                        </option>

                                        {unbindDevices.map(dev => (
                                            <option key={dev.id} value={dev.id}>
                                                #{dev.id} - {dev.deviceName || "Chưa đặt tên"} ({dev.deviceType.typeName})
                                            </option>
                                        ))}

                                    </select>

                                </div>

                                {/* Nhập GPIO */}
                                <div>

                                    <label htmlFor="bindGpio" className="block text-sm font-medium mb-2">
                                        GPIO
                                    </label>

                                    <input
                                        id="bindGpio"
                                        type="number"
                                        min={0}
                                        step={1}
                                        className="w-full border border-app-border rounded-lg px-3 py-2.5 outline-none focus:border-primary"
                                        placeholder="Nhập GPIO, ví dụ 25"
                                        value={gpio}
                                        disabled={isLoading}
                                        onChange={e => setGpio(e.target.value)}
                                    />

                                </div>

                            </div>

                            {/* Hiển thị GPIO đang sử dụng */}
                            <div className="bg-app-bg border border-app-border rounded-lg p-4">

                                <p className="text-sm font-medium mb-3">
                                    GPIO đang được sử dụng
                                </p>

                                <div className="flex flex-wrap gap-2">

                                    {devicesOfMicrocontroller.filter(dev => dev.gpio != null).map(dev => (
                                        <span key={dev.id} className="bg-primary-light text-primary-hover rounded-md px-3 py-1 text-sm">
                                            GPIO {dev.gpio}
                                        </span>
                                    ))}

                                    {devicesOfMicrocontroller.every(dev => dev.gpio == null) && (
                                        <span className="text-sm text-app-muted">
                                            Chưa có GPIO nào được sử dụng.
                                        </span>
                                    )}

                                </div>

                            </div>

                            {/* Thông báo lưu ý */}
                            <div className="bg-orange-50 border border-orange-200 text-orange-700 rounded-lg p-4 text-sm">
                                Thiết bị chỉ được xác nhận đã liên kết sau khi hệ thống nhận và xử lý phản hồi thành công từ vi điều khiển.
                            </div>

                            {/* Nút xác nhận liên kết */}
                            <div className="flex justify-end">

                                <button
                                    className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-lg font-medium disabled:opacity-50"
                                    disabled={isLoading || deviceId === 0 || !gpio.trim()}
                                    onClick={handleBindDevice}
                                >
                                    <Link2 size={18} />
                                    Liên kết thiết bị
                                </button>

                            </div>

                        </div>
                    )}

                </div>
            )}

        </div>
    );
}