// - Nút mở và đóng Chatbot.
// - Khung giao diện hội thoại.
// - Hiển thị danh sách tin nhắn.
// - Ô nhập văn bản, nút gửi, nút microphone.
// - Quản lý state hội thoại.
// - Gọi API xử lý câu lệnh.
// - Tiếp nhận phản hồi từ Server qua WebSocket nếu cần.

import { useState, useEffect, useRef, useCallback } from "react";
import {MessageCircle, Bot, X, Mic,MicOff, Send } from "lucide-react"

import { useContext } from "react";
import { AuthContext } from "../../1_context/AuthProvider";
import { callPostNlp } from "../../5_apis/natural";
import { useSpeechRecognition } from "./useSpeechRecognition";

import { webSocketManager } from "../../1_context/WebSocketManager";

interface ChatMessage
{
    id: number;
    role: "user"|"assistant";
    content: string;
}

const WEBSOCKET_EVENTS = [
    "CREATE_DEVICE_RESPONSE",
    "DELETE_DEVICE_RESPONSE",
    "REFRESH_DEVICE_RESPONSE",
    "DEVICE_CONTROL_RESPONSE",
    "REFRESH_SCHEDULE_RESPONSE",
    "REFRESH_TIME_ACK",
    "RESTORE_STATE_REQUEST"
];

export function ChatbotWidget()
{
    // 1, mở hay ko
    const [isOpen, setIsOpen] = useState(false);
    
    // 2. chứa lịch sử hội thoại của phiên
    const [messages, setMessages] = useState<ChatMessage[]>([{
        id: 1,
        role: "assistant",
        content: "Xin chào! Thí chủ muốn điều khiển thiết bị nào?"
    }])

    // 3. nhập câu lệnh
    const [inputText, setInputText] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    // 4. useRef dùng để lưu tham chiếu tới 1 phần tử HTML nằm ở cuối danh sách tin nhắn
    const messagesEndRef = useRef<HTMLDivElement|null>(null);

    // 5. lấy thông tin từ cha
    const authContext = useContext(AuthContext);
    const access_token = authContext?.authInfor?.access_token;

    // 6. thông tin bên nhận dạng
    const {
        isSupported,
        isListening,
        speechError,
        startListening,
        stopListening
    } = useSpeechRecognition();

    // 0. hàm thêm tin nhắn: viết như này để giữ tham chiếu
    const addMessage = useCallback((role: "user" | "assistant", content: string) =>
    {
        setMessages(old => [
            ...old,
            {
                id: old.length+1,
                role: role,
                content: content
            }
        ]);
    }, []);

    // xử lý dữ liệu mỗi khi nhận từ websocket
    useEffect(()=>{
        if(!access_token) return;
        // hàm xử lý
        function handleWebSocketMessage(data: unknown)
        {
            if(data == null || typeof data !== "object") return;
            if(!("message" in data)) return;
            if(typeof data.message !== "string") return;

            addMessage("assistant", data.message);
        }

        // 2. Đăng ký callback cho tất cả event
        for(const event of WEBSOCKET_EVENTS)
        {
            webSocketManager.subcribeFunctionCallback(event, handleWebSocketMessage);
        }

        // 3. Hủy đăng ký callback
        return () =>
        {
            for(const event of WEBSOCKET_EVENTS)
            {
                webSocketManager.disSubcribeFunctionCallback(event, handleWebSocketMessage);
            }
        };
    }, [access_token, addMessage]);

    // 1. khi bấm gửi 1 message
    async function handleSendMessage()
    {
        if(isLoading ||  isListening || !inputText.trim()) return;
        if(!access_token)
        {
            addMessage("assistant", "Không có thông tin xác thực tài khoản.");
            return;
        }

        const text = inputText.trim();

        if(text.length > 253)
        {
            addMessage("assistant", "Câu lệnh không được vượt quá 253 ký tự.");
            return;
        }

        // 1. Thêm tin nhắn người dùng
        addMessage("user", text);

        // 2. Xóa nội dung ô nhập
        setInputText("");

        // 3. Bật trạng thái đang xử lý
        setIsLoading(true);

        try
        {
            // 4. Gửi câu lệnh đến ManagementServer
            const result = await callPostNlp(text.trim().toLowerCase(), access_token);

            // 5. Hiển thị phản hồi từ Server
            const content = typeof result === "string" ? result : JSON.stringify(result, null, 2);

            addMessage("assistant", content ?? "Server đã trả về phản hồi.");
        }
        catch(error)
        {
            console.log(error);
            addMessage("assistant", "Không nhận được phản hồi thành công. Vui lòng kiểm tra trạng thái thiết bị.");
        }
        finally
        {
            // 6. Kết thúc xử lý HTTP
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if(isOpen)
        {
            messagesEndRef.current?.scrollIntoView({behavior: "smooth"});
        }
    }, [messages, isOpen, isLoading]);

    

    // hàm xử lý khi bấm Microphone
    function handleMicrophone()
    {
        if(isLoading) return;
        if(isListening) {stopListening();}
        else 
        {
            startListening(text=>setInputText(text));
        }
    }


    return (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30">

            {/* 0. nút mở Chatbot */}
            {!isOpen && (
                <button
                className="flex items-center justify-center gap-3 bg-sidebar hover:bg-sidebar-active text-white px-5 h-14 rounded-full shadow-lg"
                onClick={() => setIsOpen(true)} // false thì để nút khác
                >
                    <MessageCircle size={28}/>
                    <span className="font-medium">Trợ lý Smart Home</span>
                </button>
            )}

            {isOpen && (
                <div className="flex flex-col w-[calc(100vw-2rem)] max-w-[440px] h-[min(620px,calc(100dvh-5rem))] bg-white border border-app-border rounded-xl shadow-xl overflow-hidden">
                    {/* 1. Header */}
                    <header className="flex items-center gap-3 px-5 py-4 bg-sidebar text-white shrink-0">

                        <div className="flex items-center justify-center w-11 h-11 rounded-lg bg-white/10 text-sidebar-accent">
                            <Bot size={26}/>
                        </div>

                        <div className="flex-1">
                            <h2 className="font-semibold">
                                Smart Home Assistant
                            </h2>

                            <p className="mt-1 text-xs text-sidebar-muted">
                                Trợ lý điều khiển thông minh
                            </p>
                        </div>

                        <button 
                        className="p-2 rounded-md text-sidebar-muted hover:bg-white/10 hover:text-white"
                        aria-label="Đóng trợ lý"
                        onClick={() =>
                        {
                            if(isListening) stopListening();
                            setIsOpen(false);
                        }}
                        >
                            <X size={21}/>
                        </button>
                    </header>

                    {/* 2. khu vực hội thoại */}
                    <div className="flex-1 min-h-0 overflow-y-auto bg-app-bg px-4 py-5 space-y-5">
                        
                        {messages.map(msg => (
                            <div key={msg.id} className={`flex items-start gap-2.5 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                                {/* Avatar Chatbot */}
                                {msg.role==="assistant" && (
                                    <div className="flex items-center justify-center w-8 h-8 shrink-0 rounded-md bg-primary-light text-primary">
                                        <Bot size={18}/>
                                    </div>
                                )}
                                {/* nội dung*/}
                                <div className="max-w-[82%] min-w-0">

                                    <p className={`text-[11px] font-medium text-app-muted mb-1.5 ${msg.role === "user" ? "text-right" : ""}`}>
                                        {msg.role === "user" ? "Bạn" : "Smart Home"}
                                    </p>

                                    <div className={`px-4 py-3 rounded-lg text-sm leading-relaxed whitespace-pre-wrap break-words ${msg.role === "user" ? "bg-primary text-white rounded-tr-sm" : "bg-white border border-app-border text-app-text rounded-tl-sm"}`}>
                                        {msg.content}
                                    </div>

                                </div>
                            </div>
                        ))}

                        {isLoading && (
                            <div className="flex items-start gap-2.5">

                                <div className="flex items-center justify-center w-8 h-8 shrink-0 rounded-md bg-primary-light text-primary">
                                    <Bot size={18}/>
                                </div>

                                <div className="px-4 py-3 rounded-lg border border-app-border bg-white text-sm text-app-muted">
                                    Đang xử lý câu lệnh...
                                </div>

                            </div>
                        )}

                        <div ref={messagesEndRef}/>

                    </div>

                    {/* 3. Khu vực nhập câu lệnh */}
                    <div className="shrink-0 bg-white border-t border-app-border p-3">
                        <form
                        className="flex items-center gap-2 border border-app-border rounded-lg p-1.5 focus-within:border-primary"
                        onSubmit={e =>
                        {
                            e.preventDefault();
                            handleSendMessage();
                        }}
                        >
                            {/* Nút Microphone */}
                            <button
                                type="button"
                                className={`flex items-center justify-center w-10 h-10 shrink-0 rounded-md disabled:opacity-50 ${isListening ? "bg-red-50 text-red-600" : "text-app-muted hover:text-primary hover:bg-primary-light"}`}
                                disabled={isLoading || !isSupported}
                                onClick={handleMicrophone}
                                title={isListening ? "Dừng nhận dạng" : "Bắt đầu nhận dạng"}
                            >
                                {isListening ? <MicOff size={22}/> : <Mic size={22}/>}
                            </button>

                            {/* Ô nhập văn bản */}
                            <input
                                type="text"
                                maxLength={253}
                                className="flex-1 min-w-0 bg-transparent px-2 py-2 text-sm outline-none placeholder:text-app-muted"
                                placeholder={isListening ? "Đang nghe..." : "Nhập câu lệnh..."}
                                value={inputText}
                                disabled={isLoading || isListening}
                                onChange={e => setInputText(e.target.value)}
                            />

                            {/* Nút gửi câu lệnh */}
                            <button
                                type="submit"
                                className="flex items-center justify-center w-10 h-10 shrink-0 rounded-md bg-primary hover:bg-primary-hover text-white disabled:opacity-40"
                                disabled={isLoading || isListening || !inputText.trim()}
                                aria-label="Gửi câu lệnh"

                            >
                                <Send size={18}/>
                            </button>

                        </form>
                    
                        {speechError && (
                            <p className="px-3 py-2 text-xs text-red-500">
                                {speechError}
                            </p>
                        )}

                        {/* Footer */}
                        <div className="flex items-center justify-between gap-2 mt-2.5 px-1 text-[11px] text-app-muted">

                            <span>Smart Home Assistant</span>

                            <span>{inputText.length}/253</span>

                        </div>
                    </div>

                </div>
            )}

        </div>
    );
}