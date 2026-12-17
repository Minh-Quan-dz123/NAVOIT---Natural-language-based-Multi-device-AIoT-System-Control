import {io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';

type functionForCallBack = (data: unknown) => void;

// 1. Các event mặc định của Socket.IO
export const CONNECT = "connect";
export const DISCONNECT = "disconnect";
export const CONNECT_ERROR = "connect_error";

// 2. Các event nhận từ Backend
export const READY = "ready";
export const CREATE_DEVICE_RESPONSE = "CREATE_DEVICE_RESPONSE";
export const DELETE_DEVICE_RESPONSE = "DELETE_DEVICE_RESPONSE";
export const REFRESH_DEVICE_RESPONSE = "REFRESH_DEVICE_RESPONSE";
export const DEVICE_CONTROL_RESPONSE = "DEVICE_CONTROL_RESPONSE";
export const REFRESH_SCHEDULE_RESPONSE = "REFRESH_SCHEDULE_RESPONSE";
export const REFRESH_TIME_ACK = "REFRESH_TIME_ACK";
export const RESTORE_STATE_REQUEST = "RESTORE_STATE_REQUEST";


// 3. Event nội bộ của Frontend
export const UPDATE_STATE = "update_state";


class WebSocketManager
{
    // 1. tạo 1 client socket
    // 2. map callback
    // 3. isConnected
    private socketClient: Socket|null = null;
    private mapCallBack = new Map<string, Set<functionForCallBack>>();

    public isConnected = false;

    // 1. hàm khởi tạo (AuthProvider gọi)
    public connect(access_token:string) 
    {
        if(!access_token?.trim()) throw new TypeError("Lỗi access_token rỗng");
        this.disconnect()

        // gọi kết nối 
        const socket = io("http://localhost:3000", {
            auth: {
                token: access_token
            },
            autoConnect: false
        });
        this.socketClient = socket; // đều tham chiếu tới 1 đối tượng

        // 1. đăng ký với socket Client các hàm mặc định
        this.socketClient.on('connect', () => {
            console.log("Đã kết nối");
        }); 
        
        this.socketClient.on("disconnect", () => {
            console.log("Đã hủy kết nối");
            this.isConnected = false;
        });

        // 2 đăng ký các hàm có trong BE
        this.socketClient.on("ready", () => {
            console.log("Đã đăng ký kết nối hợp lệ");
            this.isConnected = true;
        });

        // 3. thực thi khi nhận 1 event bất kì
        this.socketClient.onAny((eventName: string, data: any) => {
            // STT	Event	Ý nghĩa
            // 1	ready	Kết nối và xác thực WebSocket thành công
            // 2	CREATE_DEVICE_RESPONSE	Kết quả tạo liên kết thiết bị
            // 3	DELETE_DEVICE_RESPONSE	Kết quả xóa liên kết thiết bị
            // 4	REFRESH_DEVICE_RESPONSE	Thông báo kiểm tra và đồng bộ thiết bị
            // 5	DEVICE_CONTROL_RESPONSE	Kết quả xử lý lệnh điều khiển thiết bị
            // 6	REFRESH_SCHEDULE_RESPONSE	Thông báo kiểm tra và đồng bộ lịch
            // 7	REFRESH_TIME_ACK	Kết quả đồng bộ thời gian
            // 8	RESTORE_STATE_REQUEST	Thông báo khôi phục trạng thái MCU, kèm danh sách lịch bị xóa
            console.log("Event nhận từ Backend:", eventName, data);
            const fnc = this.mapCallBack.get(eventName);
            if(fnc == null) return;
            for(const x of fnc) 
            {
                x(data);
            } 

            // gọi hàm updateState cho AuthProvider để cập nhật thông tin
            const updateFnc = this.mapCallBack.get(UPDATE_STATE);
            if(updateFnc != null)
            {
                for(const x of updateFnc)
                {
                    x(data);
                }
            }
        })

        // 4. khi có lỗi kết nối
        this.socketClient.on("connect_error", (error) => {
            console.log("Kết nối thất bại", error);
            this.isConnected = false;
        });

        this.socketClient.connect();
    };

    // 2. hàm ngắt kết nối
    public disconnect()
    {
        if(this.socketClient == null) return;
        this.socketClient.disconnect();
        this.socketClient = null;
        this.isConnected = false;
    };

    // 3. client đăng ký callback
    public subcribeFunctionCallback(eventName: string, callback: functionForCallBack)
    {
        const fnc = this.mapCallBack.get(eventName);
        if(fnc != null)
        {
            fnc.add(callback);
            return;
        }
        const newSet = new Set<functionForCallBack>();
        newSet.add(callback);
        this.mapCallBack.set(eventName, newSet);
    }

    // 4. hủy đăng ký callback
    public disSubcribeFunctionCallback(eventName: string, callback: functionForCallBack)
    {
        const fnc = this.mapCallBack.get(eventName);
        if(fnc == null) return;
        
        fnc.delete(callback);
        if(fnc.size == 0) this.mapCallBack.delete(eventName);
    }

}

export const webSocketManager = new WebSocketManager();

