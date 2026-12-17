import { Users, Cpu, Layers, Lightbulb, RefreshCw } from "lucide-react";

import { callAdminGetOverview } from "../../5_apis/admin";
import { useAdminData, panel, secondaryButton } from "./useAdminData";

export function AdminHomePage()
{
    const {data, isLoading, error, refresh} = useAdminData(callAdminGetOverview);

    const statistics = [
        {name: "Tổng số tài khoản", value: data?.users.length, icon: Users},
        {name: "Tổng số vi điều khiển", value: data?.microcontrollers.length, icon: Cpu},
        {name: "Loại thiết bị", value: data?.deviceTypes.length, icon: Lightbulb},
        {name: "Loại vi điều khiển", value: data?.microcontrollerTypes.length, icon: Layers}
    ];

    const ownedMcu = data?.microcontrollers.filter(mcu => mcu.userId != null).length;
    const unownedMcu = data?.microcontrollers.filter(mcu => mcu.userId == null).length;

    return (
        <div className="space-y-6">

            {/* 1. Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">

                <div>
                    <h1 className="text-2xl font-semibold">Tổng quan hệ thống</h1>
                    <p className="text-app-muted mt-1">Theo dõi dữ liệu toàn hệ thống Smart Home.</p>
                </div>

                <button className={`${secondaryButton} flex items-center gap-2`}
                    disabled={isLoading}
                    onClick={refresh}
                >
                    <RefreshCw size={18}/>
                    Tải lại
                </button>

            </div>

            {isLoading && <p className="text-app-muted">Đang tải dữ liệu...</p>}
            {error && <p className="text-red-500">{error}</p>}

            {/* 2. Thống kê */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

                {statistics.map(item => (
                    <div key={item.name} className={panel}>

                        <div className="flex items-center justify-between">

                            <p className="text-sm text-app-muted">{item.name}</p>

                            <div className="p-3 bg-primary-light text-primary rounded-lg">
                                <item.icon size={22}/>
                            </div>

                        </div>

                        <p className="text-3xl font-semibold mt-3">
                            {item.value ?? "—"}
                        </p>

                    </div>
                ))}

            </div>

            {/* 3. Tình trạng sở hữu MCU */}
            <div className={panel}>

                <h2 className="text-lg font-semibold mb-4">Tình trạng vi điều khiển</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                    <div className="bg-primary-light rounded-lg p-5">
                        <p className="text-primary-hover">Đã có chủ sở hữu</p>
                        <p className="text-3xl font-semibold mt-2">{ownedMcu ?? "—"}</p>
                    </div>

                    <div className="bg-orange-50 rounded-lg p-5">
                        <p className="text-orange-600">Chưa có chủ sở hữu</p>
                        <p className="text-3xl font-semibold mt-2">{unownedMcu ?? "—"}</p>
                    </div>

                </div>

            </div>

            {/* 4. Danh sách vi điều khiển */}
            <div className={panel}>

                <h2 className="text-lg font-semibold mb-4">Danh sách vi điều khiển</h2>

                <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                        <thead className="bg-app-bg">
                            <tr>
                                <th className="p-3">ID</th>
                                <th className="p-3">MAC Address</th>
                                <th className="p-3">Loại MCU</th>
                                <th className="p-3">Chủ sở hữu</th>
                            </tr>
                        </thead>

                        <tbody>

                            {data?.microcontrollers.map(mcu => (
                                <tr key={mcu.id} className="border-t border-app-border">
                                    <td className="p-3">#{mcu.id}</td>
                                    <td className="p-3">{mcu.macAddress}</td>
                                    <td className="p-3">{mcu.microcontrollerType.typeName}</td>
                                    <td className="p-3">
                                        {data.users.find(user => user.id === mcu.userId)?.username ?? "Chưa xác định chủ sở hữu"}
                                    </td>
                                </tr>
                            ))}

                        </tbody>

                    </table>

                    {data?.microcontrollers.length === 0 && (
                        <p className="text-center text-app-muted p-6">Chưa có vi điều khiển.</p>
                    )}

                </div>

            </div>

        </div>
    );
}