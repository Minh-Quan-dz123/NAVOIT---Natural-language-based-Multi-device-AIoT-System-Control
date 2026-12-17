import { useContext, useState, useEffect } from "react";
import { AuthContext } from "../../1_context/AuthProvider";
import { Lightbulb, Link2, Unlink , Clock, Pencil, Trash2, Search, X, Save } from "lucide-react";
import type { DeviceType } from "../../6_types/device";
import { callGetDeviceTypes } from "../../5_apis/deviceType";
import { callDeleteDeviceById, callPatchDeviceById, callPostDevice, callUnbindDeviceById } from "../../5_apis/device";
import { DeviceActions } from "../../4_component/Other/DeviceActions";

export function DevicePage()
{
    // 1. header giới thiệu
    // 2. thống kê device như số lượng device của user, số lượng device ứng với 3 trạng thái liên kết
    // 3. khung xem và chỉnh sửa , unbind (chưa cho chỉnh MCU)
    // 4. khu vực xem tất cả device
    // - thanh lọc theo tên
    // - thanh lọc theo loại (ko hẳn là thanh tìm kiếm mà là danh sách lựa chọn)
    // - thanh lọc theo trạng thái (ko hẳn là thanh tìm kiếm mà là danh sách lựa chọn)
    // - trạng thái và loại thì dùng lựa chọn nhiều, tức 1 device thỏa mãn 1 trong các điều khiển, chứ ko phải là thỏa mãn hết
    // - table, bấm vào 1 hàng thì hiển thị trên khu vực xem và chỉnh sửa (phải có nút chỉnh sửa thì mới được chỉnh sửa)
    // - có cả nút xóa ở mỗi hàng
    // 
    // 5. trên đầu có thêm + thêm thiết bị, khi bấm vào thêm thiết bị thì hiển thị đè lên màn hình hiện tại của pages 
    

    // 2. devices trong table
    // search
    const [textSearch, setTextSearch] = useState<string>("");
    const [deviceTypesFilter, setDeviceTypesFilter]= useState<number[]>([]);
    const [deviceStatusFilter, setDeviceStatusFilter]= useState<string[]>([]);

    // 4. device được chọn để chỉnh sửa hoặc xem
    const [selectedDeviceId, setSelectedDeviceId] = useState<number|null>(null);


    const [isEditing, setIsEditing] = useState(false);
    // khi thêm hoặc sửa thiết bị như nhập
    const [deviceName, setDeviceName] = useState("");
    const [deviceTypeId, setDeviceTypeId] = useState<number>(0);

    // 5. Danh sách tất cả loại thiết bị mà hệ thống hỗ trợ
    const [deviceTypes, setDeviceTypes] = useState<DeviceType[]>([]);

    // 6. State xử lý API
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    // 7. state khi tạo
    const [isCreatingDevice, setIsCreatingDevice] = useState(false);

    const [deleteSelectedDeviceId, setDeleteSelectedDeviceId] = useState<number|null>(null);

    const authContext = useContext(AuthContext);
    
    const access_token = authContext?.authInfor?.access_token;

    // 1. devices tổng
    const devices = authContext?.authInfor?.userCatalog?.devices ?? [];

    // Khai báo sau khi lấy được devices
    const deviceSelected = devices?.find(dev => dev.id === selectedDeviceId) ?? null;

    // cứ khi nào 1 state thay đổi thì 
    const devicesInTable = devices?.filter(dev =>
    {
        const text = textSearch.trim().toLowerCase();

        // Tìm theo tên
        const matchName = (dev.deviceName ?? "").toLowerCase().includes(text);

        // Tìm theo mô tả
        const matchDescription = (dev.description ?? "").toLowerCase().includes(text);

        // Tìm theo tag
        const matchTag = dev.tagGroups.some(group => group.tags.some(tag => tag.value.toLowerCase().includes(text)));

        // Lọc theo loại thiết bị
        const matchType = deviceTypesFilter.length === 0 || deviceTypesFilter.includes(dev.deviceTypeId);

        // Lọc theo trạng thái liên kết
        const matchStatus = deviceStatusFilter.length === 0 || deviceStatusFilter.includes(dev.bindingStatus);

        return (matchName || matchDescription || matchTag) && matchType && matchStatus;
    });


    // 1. Gọi API lấy các loại thiết bị
    useEffect(() =>
    {
        if(!access_token) return;
        // lấy token từ cha
        const token = access_token;
        let cancelled = false;

        async function getDeviceTypes()
        {
            try
            {
                const data = await callGetDeviceTypes(token);
                if(!cancelled) setDeviceTypes(data);
            }
            catch(error)
            {
                console.log(error);
                if(!cancelled) setError("Không thể lấy danh sách loại thiết bị.");
            }
        }

        getDeviceTypes();

        return () => {cancelled = true};

    }, [access_token]);

    if(authContext==null || authContext.authInfor == null || authContext.authInfor.userCatalog == null)
    {
        return(
            // thông báo chưa có bất kì thông tin gì
            <div className="bg-white border border-app-border rounded-lg p-10 text-center text-app-muted">
                Chưa có thông tin tài khoản.
            </div>
        );
    }

    // --------- Phần khu vực 2 - thống kê thiết bị ---------------
    const totalDevices = devices.length;
    const totalDevicesBinded = devices.filter(dev => dev.bindingStatus === "binded").length;
    const totalDevicesUnBinded = devices.filter(dev => dev.bindingStatus === "unbind").length;
    const totalDevicesPending = devices.filter(dev => dev.bindingStatus === "pending").length;

    // 3. hàm tạo và update thiết bị
    // (dùng chung cho thêm và sửa)
    async function handleSaveDevice()
    {
        if(!access_token)
        {
            setError("Không có access token")
            return;
        }

        if(isLoading) return;

        if(!deviceName.trim() || deviceTypeId <= 0)
        {
            setError("Vui lòng nhập đầy đủ tên và loại thiết bị.");
            return;
        }

        setIsLoading(true);
        setError("");
        
        try
        {
            if(isCreatingDevice)
            {
                await callPostDevice({
                    deviceName: deviceName.trim(),
                    deviceTypeId: deviceTypeId
                }, access_token);

                setIsCreatingDevice(false);
            }
            else if(isEditing && deviceSelected != null)
            {
                await callPatchDeviceById(deviceSelected.id, access_token, {
                    deviceName: deviceName.trim(),
                    deviceTypeId: deviceTypeId
                });

                setIsEditing(false);
          
            }
            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setError("Đã lưu thiết bị nhưng chưa thể tải lại dữ liệu.");
            }
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể lưu thiết bị. Vui lòng kiểm tra lại.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 4. hàm chọn device theo id
    function handleSelectDevice(id: number)
    {
        if(!isLoading)
        {
            setSelectedDeviceId(id);
            setIsEditing(false);
            setError("");
        }
    }

    // 5. hàm call api xóa thiết bị
    async function handleDeleteDeviceById()
    {
        if(!access_token)
        {
            setError("Không có access token")
            return;
        }
        if(deleteSelectedDeviceId == null || isLoading) return;

        setIsLoading(true);
        setError("");
        

        try
        {
            
            await callDeleteDeviceById(deleteSelectedDeviceId, access_token);

            // Nếu đang xem thiết bị vừa xóa thì bỏ chọn
            if(deviceSelected?.id === deleteSelectedDeviceId)
            {
                setSelectedDeviceId(null);
                setIsEditing(false);
            }

            setDeleteSelectedDeviceId(null);

            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setError("Đã xóa thiết bị nhưng chưa thể tải lại dữ liệu.");
            }
        }
        catch(error)
        {
            console.log(error);
            setError("Không thể xóa thiết bị. Vui lòng kiểm tra trạng thái liên kết.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 6. xóa liên kết
    async function handleUnbindDevice() 
    {
        if(!access_token)
        {
            setError("Không có access token")
            return;
        }

        if(!deviceSelected || deviceSelected.bindingStatus !== "pending" || isLoading) return;

        setIsLoading(true);
        setError("");

        try
        {
            await callUnbindDeviceById(deviceSelected.id, access_token);

            try
            {
                await authContext?.refreshCatalog();
            }
            catch(error)
            {
                console.log(error);
                setError("Đã giải phóng pending nhưng chưa thể tải lại dữ liệu.");
            }
        }
        catch(error)
        {
            console.log(error);
            setError("Chưa thể giải phóng trạng thái pending.");
        }
        finally
        {
            setIsLoading(false);
        }
    }

    // 7. hàm thiết lập các chỉ số để tạo giao diện mở khung tạo thiết bị
    function handleOpenCreate()
    {
        setIsEditing(false);
        setDeviceName("");
        setDeviceTypeId(0);
        setError("");
        setIsCreatingDevice(true);
    }

    return (
        <div className="space-y-6 text-app-text">
            {/* 1. Header và nút thêm thiết bị */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold">Quản lý thiết bị</h1>
                    <p className="mt-2 text-app-muted">
                        Xem và quản lý các thiết bị trong hệ thống Smart Home.
                    </p>
                </div>

                <button className="flex items-center gap-2 bg-primary hover:bg-primary-hover text-white px-4 py-3 rounded-lg font-medium disabled:opacity-50" 
                onClick={handleOpenCreate}
                disabled={isLoading}
                >
                    Thêm thiết bị
                </button>
            </div>

            {/* thông báo lỗi chung nếu server bị gì */}
            {error && !isCreatingDevice && deleteSelectedDeviceId == null && (
                <div className="bg-red-50 border border-red-200 text-red-600 rounded-lg p-4">
                    {error}
                </div>
            )}

            {/* 2. thống kê thiết bị - 4 cái */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                 <div className="bg-white border border-app-border rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-app-muted">Tổng thiết bị</p>
                        <Lightbulb size={24} className="text-primary" />
                    </div>
                    <p className="mt-3 text-3xl font-semibold">{totalDevices}</p>
                </div>

                <div className="bg-white border border-app-border rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-app-muted">Đã liên kết</p>
                        <Link2 size={24} className="text-primary" />
                    </div>
                    <p className="mt-3 text-3xl font-semibold text-primary">{totalDevicesBinded}</p>
                </div>

                <div className="bg-white border border-app-border rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-app-muted">Chưa liên kết</p>
                        <Unlink size={24} className="text-app-muted" />
                    </div>
                    <p className="mt-3 text-3xl font-semibold text-gray-600">{totalDevicesUnBinded}</p>
                </div>

                <div className="bg-white border border-app-border rounded-lg p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-app-muted">Đang xử lý</p>
                        <Clock size={24} className="text-orange-500" />
                    </div>
                    <p className="mt-3 text-3xl font-semibold text-orange-500">{totalDevicesPending}</p>
                </div>

            </div>

            {/* 3. khung xem là chỉnh sửa */}
            <div className="bg-white border border-app-border rounded-lg">
                {/* 3.1. header khung */}
                <header className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-app-border">
                    <h2 className="text-lg font-semibold">
                        Thông tin thiết bị {deviceSelected && `${deviceSelected.id}`}
                    </h2>

                    {deviceSelected && !isEditing && (
                        <button className="flex items-center gap-2 px-4 py-2 border border-primary text-primary rounded-lg hover:bg-primary-light disabled:opacity-50" 
                        disabled={isLoading}
                        onClick={() => {
                            if(!deviceSelected) return;
                            setDeviceName(deviceSelected.deviceName ?? "");
                            setDeviceTypeId(deviceSelected.deviceTypeId);
                            setIsEditing(true);
                            setError("");
                        }}
                        >
                            <Pencil size={16} />
                            Chỉnh sửa
                        </button>
                    )}

                    {deviceSelected && isEditing && (
                        <div className="flex items-center gap-2">

                            <button className="flex items-center gap-2 px-4 py-2 border border-app-border rounded-lg hover:bg-gray-100 disabled:opacity-50" 
                            disabled={isLoading} 
                            onClick={() => setIsEditing(false)}>
                                <X size={16} />
                                Hủy
                            </button>

                            <button className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover disabled:opacity-50"
                            disabled={isLoading} 
                            onClick={handleSaveDevice}
                            >
                                    <Save size={16} />
                                    {isLoading ? "Đang lưu..." : "Lưu thay đổi"}
                            </button>
                        </div>
                    )}
                </header>

                {/* 3.2. khu vực hiển thị thông tin chia làm 2 cột */}
                {!deviceSelected && (
                    <div className="flex flex-col items-center justify-center gap-3 p-12 text-app-muted">
                        <Lightbulb size={42} className="text-gray-300" />
                        <p>Chọn một thiết bị trong bảng bên dưới để xem thông tin.</p>
                    </div>
                )}
                {deviceSelected && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
                        {/* 3.2.1. Bên trái */}
                        <div className="space-y-5">
                            {/* ID */}
                            <div>
                                <p className="text-sm text-app-muted">ID thiết bị</p>
                                <p className="mt-1 font-medium">#{deviceSelected.id}</p>
                            </div>

                            {/* Tên thiết bị */}
                            <div>
                                <p className="text-sm text-app-muted mb-1">Tên thiết bị</p>
                                {!isEditing && (
                                    <p className="font-medium">{deviceSelected.deviceName || "Chưa đặt tên"}</p>
                                )}

                                {isEditing && (
                                    <input
                                        className="w-full border border-app-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                                        value={deviceName}
                                        disabled={isLoading}
                                        onChange={e => setDeviceName(e.target.value)}
                                    />
                                )}
                            </div>

                            {/* Loại thiết bị */}
                            <div>
                                <p className="text-sm text-app-muted mb-1">Loại thiết bị</p>
                                {!isEditing && (
                                    <p className="font-medium">{deviceSelected.deviceType.typeName}</p>
                                )}

                                {isEditing && (
                                    <select
                                        className="w-full border border-app-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                                        value={deviceTypeId}
                                        disabled={isLoading}
                                        onChange={e => setDeviceTypeId(Number(e.target.value))}
                                    >
                                        <option value = {0}> Chọn loại thiết bị</option>
                                        {deviceTypes.map(type => (
                                            <option key = {type.id} value = {type.id}>
                                                {type.typeName}
                                            </option>
                                        ))} 
                                    </select>
                                )}
                            </div>
                            

                        </div>

                        {/* 3.2.2 - bên phải */}
                        <div className="space-y-5">
                            {/* Vi điều khiển */}
                            <div>
                                <p className="text-sm text-app-muted">ID vi điều khiển</p>
                                <p className="mt-1 font-medium">
                                    {deviceSelected.microcontrollerId ?? "Chưa liên kết"}
                                </p>
                            </div>

                            {/* GPIO */}
                            <div>
                                <p className="text-sm text-app-muted">GPIO</p>
                                <p className="mt-1 font-medium">
                                    {deviceSelected.gpio ?? "Chưa liên kết"}
                                </p>
                            </div>

                            {/* Trạng thái liên kết */}
                            <div>
                                <p className="text-sm text-app-muted mb-2">Trạng thái liên kết</p>

                                {deviceSelected.bindingStatus === "binded" && (
                                    <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm">
                                        Đã liên kết
                                    </span>
                                )}

                                {deviceSelected.bindingStatus === "unbind" && (
                                    <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-sm">
                                        Chưa liên kết
                                    </span>
                                )}

                                {deviceSelected.bindingStatus === "pending" && (
                                    <div className="flex flex-wrap items-center gap-3">
                                        <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-sm">
                                            Đang xử lý
                                        </span>

                                        <button className="text-sm text-orange-600 hover:underline disabled:opacity-50" 
                                            disabled={isLoading || isEditing} 
                                            onClick={handleUnbindDevice}
                                        >
                                                Giải phóng pending
                                        </button>
                                    </div>
                                )}

                            </div>

                        </div>

                        <div className="md:col-span-2">

                            <DeviceActions
                                key={deviceSelected.id}
                                device={deviceSelected}
                                disabled={isLoading || isEditing}
                            />

                        </div>

                    </div>
                )}

                
                
            </div>

            {/* 4. khu vực danh sách */}
            <div className="bg-white border border-app-border rounded-lg">
                {/* 4.1. thanh tìm kiếm theo tên thiết bị, mô tả thiết bị, tag */}
                <div className="p-5 border-b border-app-border space-y-4">
                    <h2 className="text-lg font-semibold">Danh sách thiết bị</h2>
                    <div className="flex flex-wrap items-center gap-3">
                        
                        {/* 4.1. Thanh tìm kiếm theo tên, mô tả và tag */}
                        <div className="flex flex-1 min-w-60 items-center gap-3 border border-app-border rounded-lg px-3 py-2 focus-within:border-primary">

                            <Search size={20} className="text-gray-400" />

                            <input
                                className="w-full outline-none"
                                placeholder="Tìm theo tên, mô tả hoặc Tag..."
                                value={textSearch}
                                onChange={e => setTextSearch(e.target.value)}
                            />

                        </div>

                        {/* 4.2.1. Bộ lọc nhiều loại thiết bị */}
                        <details className="relative">

                            <summary className="cursor-pointer border border-app-border rounded-lg px-4 py-2 hover:bg-app-bg">
                                Loại thiết bị ({deviceTypesFilter.length})
                            </summary>

                            <div className="absolute right-0 top-full mt-2 z-20 w-56 max-h-64 overflow-y-auto bg-white border border-app-border rounded-lg shadow-lg p-3 space-y-2">

                                <button className="text-sm text-primary hover:underline" onClick={() => setDeviceTypesFilter([])}>
                                    Bỏ tất cả lựa chọn
                                </button>

                                {deviceTypes.map(type => (
                                    <label key={type.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-app-bg cursor-pointer">

                                        <input
                                            type="checkbox"
                                            className="accent-primary"
                                            checked={deviceTypesFilter.includes(type.id)}
                                            onChange={e =>
                                            {
                                                if(e.target.checked)
                                                {
                                                    setDeviceTypesFilter(old => [...old, type.id]);
                                                }
                                                else
                                                {
                                                    setDeviceTypesFilter(old => old.filter(id => id !== type.id));
                                                }
                                            }}
                                        />

                                        {type.typeName}

                                    </label>
                                ))}

                            </div>

                        </details>

                        {/* 4.2.2. Bộ lọc nhiều trạng thái liên kết */}
                        <details className="relative">

                            <summary className="cursor-pointer border border-app-border rounded-lg px-4 py-2 hover:bg-app-bg">
                                Liên kết ({deviceStatusFilter.length})
                            </summary>

                            <div className="absolute right-0 top-full mt-2 z-20 w-56 bg-white border border-app-border rounded-lg shadow-lg p-3 space-y-2">

                                <button className="text-sm text-primary hover:underline" onClick={() => setDeviceStatusFilter([])}>
                                    Bỏ tất cả lựa chọn
                                </button>

                                {[
                                    {value: "binded", name: "Đã liên kết"},
                                    {value: "unbind", name: "Chưa liên kết"},
                                    {value: "pending", name: "Đang xử lý"}
                                ].map(status => (
                                    <label key={status.value} className="flex items-center gap-3 p-2 rounded-md hover:bg-app-bg cursor-pointer">

                                        <input
                                            type="checkbox"
                                            className="accent-primary"
                                            // trước khi bấm (trạng thái hiện tại)
                                            checked={deviceStatusFilter.includes(status.value)}
                                            // sau khi bấm 
                                            onChange={e =>
                                            {
                                                if(e.target.checked)
                                                {
                                                    setDeviceStatusFilter(old => [...old, status.value]);
                                                }
                                                else
                                                {
                                                    setDeviceStatusFilter(old => old.filter(value => value !== status.value));
                                                }
                                            }}
                                        />

                                        {status.name}

                                    </label>
                                ))}

                            </div>

                        </details>


                    </div>
                </div>

                {/* 4.3. Table danh sách thiết bị */}

                {devicesInTable.length === 0 && (
                    <div className="p-10 text-center text-app-muted">
                        Không tìm thấy thiết bị nào.
                    </div>
                )}
                 {devicesInTable.length > 0 && (
                    <div className="overflow-x-auto">

                        <table className="w-full text-left text-sm">

                            <thead className="bg-app-bg text-gray-600 whitespace-nowrap">
                                <tr>
                                    <th className="px-5 py-4">ID</th>
                                    <th className="px-5 py-4">Tên thiết bị</th>
                                    <th className="px-5 py-4">Loại thiết bị</th>
                                    <th className="px-5 py-4">MCU ID</th>
                                    <th className="px-5 py-4">GPIO</th>
                                    <th className="px-5 py-4">Liên kết</th>
                                    <th className="px-5 py-4">Lịch</th>
                                    <th className="px-5 py-4">Tags</th>
                                    <th className="px-5 py-4">Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>

                                {devicesInTable.map(dev => (
                                    <tr
                                        key={dev.id}
                                        className={`border-t border-app-border cursor-pointer ${deviceSelected?.id === dev.id ? "bg-primary-light" : "hover:bg-app-bg"}`}
                                        onClick={() =>
                                        {
                                            if(!isLoading) handleSelectDevice(dev.id);
                                        }}
                                        // Khi người dùng bấm vào bất kỳ vị trí nào trong hàng:
                                        // - Nếu đang xử lý API (isLoading == true): Không làm gì.
                                        // - Nếu không: Gọi handleSelectDevice(dev.id)
                                    >
                                        <td className="px-5 py-4">#{dev.id}</td>

                                        <td className="px-5 py-4 font-medium whitespace-nowrap">
                                            {dev.deviceName || "Chưa đặt tên"}
                                        </td>

                                        <td className="px-5 py-4">
                                            {dev.deviceType.typeName}
                                        </td>

                                        <td className="px-5 py-4">
                                            {dev.microcontrollerId ?? "—"}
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

                                        {/* Lịch */}
                                        <td className="px-5 py-4 whitespace-nowrap">

                                            {dev.schedule != null && (
                                                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs">
                                                    Có lịch
                                                </span>
                                            )}

                                            {dev.schedule == null && (
                                                <span className="text-gray-400">Không có</span>
                                            )}

                                        </td>

                                        {/* Tags */}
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

                                        {/* Nút xóa */}
                                        <td className="px-5 py-4">

                                            <button
                                                className="p-2 rounded-lg text-red-500 hover:bg-red-100 disabled:opacity-50"
                                                title="Xóa thiết bị"
                                                aria-label={`Xóa thiết bị ${dev.id}`}
                                                disabled={isLoading}
                                                onClick={e =>
                                                {
                                                    e.stopPropagation();
                                                    setError("");
                                                    setDeleteSelectedDeviceId(dev.id);
                                                }}
                                            >
                                                <Trash2 size={20} />
                                            </button>

                                        </td>

                                    </tr>
                                ))}

                            </tbody>

                        </table>

                    </div>
                )}

                {/* Số lượng thiết bị sau khi lọc */}
                <div className="border-t border-app-border p-4 text-sm text-app-muted">
                    Hiển thị {devicesInTable.length}/{totalDevices} thiết bị
                </div>

                {/* 5. Modal thêm thiết bị */}
                {isCreatingDevice &&(
                    <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" 
                    onClick={() => {if(!isLoading) setIsCreatingDevice(false)}}
                    >
                        <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl" 
                        onClick={e => e.stopPropagation()}>

                            {/* Header Modal */}
                            <header className="flex items-center justify-between p-5 border-b border-app-border">

                                <h2 className="text-xl font-semibold">Thêm thiết bị</h2>

                                <button className="p-2 rounded-lg hover:bg-gray-100" disabled={isLoading} onClick={() => setIsCreatingDevice(false)}>
                                    <X size={22} />
                                </button>

                            </header>

                            {/* Nội dung Modal */}
                            <div className="p-5 space-y-5">
                                <div>
                                    <label htmlFor="createDeviceName" className="block text-sm font-medium mb-2">
                                        Tên thiết bị
                                    </label>
                                    <input
                                        id="createDeviceName"
                                        className="w-full border border-app-border rounded-lg px-3 py-2.5 outline-none focus:border-primary"
                                        placeholder="Nhập tên thiết bị"
                                        value={deviceName}
                                        disabled={isLoading}
                                        onChange={e => setDeviceName(e.target.value)}
                                    />
                                </div>

                                <div>
                                    <label htmlFor="createDeviceType" className="block text-sm font-medium mb-2">
                                        Loại thiết bị
                                    </label>

                                    <select
                                        id="createDeviceType"
                                        className="w-full border border-app-border rounded-lg px-3 py-2.5 outline-none focus:border-primary"
                                        value={deviceTypeId}
                                        disabled={isLoading}
                                        onChange={e => setDeviceTypeId(Number(e.target.value))}
                                    >

                                        <option value={0}>Chọn loại thiết bị</option>

                                        {deviceTypes.map(type => (
                                            <option key={type.id} value={type.id}>
                                                {type.typeName}
                                            </option>
                                        ))}

                                    </select>
                                </div>

                                <p className="bg-app-bg rounded-lg p-3 text-sm text-app-muted">
                                    Thiết bị mới được tạo sẽ ở trạng thái chưa liên kết.
                                </p>

                                {error && (
                                    <p className="text-sm text-red-500">{error}</p>
                                )}

                            </div>
                                
                            {/* Footer Modal */}
                            <footer className="flex justify-end gap-3 p-5 border-t border-app-border">

                                <button className="px-4 py-2 border border-app-border rounded-lg hover:bg-gray-100 disabled:opacity-50" disabled={isLoading} onClick={() => setIsCreatingDevice(false)}>
                                    Hủy bỏ
                                </button>

                                <button className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg disabled:opacity-50" disabled={isLoading} onClick={handleSaveDevice}>
                                    {isLoading ? "Đang tạo..." : "Tạo thiết bị"}
                                </button>

                            </footer>
                            
                        </div>

                    </div>
                )}

                {/* 6. Modal xác nhận xóa thiết bị */}

                {deleteSelectedDeviceId != null && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" 
                    onClick={() => {
                        if(!isLoading) setDeleteSelectedDeviceId(null)}
                        }>

                        <div className="w-full max-w-md bg-white rounded-lg shadow-xl p-6" onClick={e => e.stopPropagation()}>

                            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 text-red-500 mb-4">
                                <Trash2 size={24} />
                            </div>

                            <h2 className="text-xl font-semibold">Xác nhận xóa thiết bị</h2>

                            <p className="mt-3 text-app-muted">
                                Bạn có chắc chắn muốn xóa thiết bị #{deleteSelectedDeviceId } không?
                            </p>

                            <p className="mt-2 text-sm text-red-500">
                                Thao tác này không thể hoàn tác.
                            </p>

                            {error && (
                                <p className="mt-3 text-sm text-red-500">{error}</p>
                            )}

                            <div className="flex justify-end gap-3 mt-6">

                                <button className="px-4 py-2 border border-app-border rounded-lg hover:bg-gray-100 disabled:opacity-50" 
                                disabled={isLoading} 
                                onClick={() => setDeleteSelectedDeviceId(null)}>
                                    Hủy bỏ
                                </button>

                                <button className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg disabled:opacity-50" 
                                disabled={isLoading} 
                                onClick={handleDeleteDeviceById}>
                                    {isLoading ? "Đang xóa..." : "Xóa thiết bị"}
                                </button>

                            </div>

                        </div>
                    </div>
                )}
            </div>

        </div>
    )
}