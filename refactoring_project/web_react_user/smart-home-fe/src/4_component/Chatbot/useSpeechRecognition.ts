/// <reference types="dom-speech-recognition" />
// yêu cầu TypeScript nạp các khai báo kiểu dữ liệu từ package @types/dom-speech-recognitio

import { useState, useRef, useEffect } from "react";

export function useSpeechRecognition()
{
    const [isListening, setIsListening] = useState(false);
    const [speechError, setSpeechError] = useState("");

    const recognitionRef = useRef<SpeechRecognition | null>(null);

    const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
    const isSupported = SpeechRecognitionClass !=null


    // 1. hàm khởi tạo đối tượng nhân dạng, dùng mỗi khi use bấm nút mic
    function startListening(onResult: (text: string) => void)
    {
        if(!SpeechRecognitionClass)
        {
            setSpeechError("Trình duyệt không hỗ trợ nhận dạng giọng nói.");
            return;
        }
        if(recognitionRef.current !=null) return;

        const recognition = new SpeechRecognitionClass();
        recognitionRef.current = recognition;

        recognition.lang = "vi-VN";
        recognition.continuous = false; // là Nhận dạng một lượt nói (ko nhận nhiều)
        recognition.interimResults = false; // là Chỉ nhận kết quả cuối cùng (ko lấy hết)
        recognition.maxAlternatives = 1;  // Chỉ yêu cầu một phương án nhận dạng

        recognition.onresult = event =>
        {
            const text = event.results[0][0].transcript;
            onResult(text);
            // khi trình duyệt nhận dạng thành công, nó tự động gọi onresult.
            // - event.results[0]: Kết quả nhận dạng đầu tiên.
            // - event.results[0][0]: Phương án nhận dạng đầu tiên.
            // - transcript: Văn bản nhận dạng được.
        }

        // Xử lý sự kiện kết thúc nhận dạng
        recognition.onend = () =>{
            recognitionRef.current = null;
            setIsListening(false);
        }

        // lỗi
        recognition.onerror = event =>
        {
            setSpeechError(`Lỗi nhận dạng giọng nói: ${event.error}`);
        };

        try
        {
            setSpeechError("");
            setIsListening(true);

            recognition.start(); // yêu cầu trình duyệt bắt đầu nhận dạng giọng nói.
            // Hàm startListening() kết thúc mà không cần đợi kết quả nhận dạng.
        }
        catch(error)
        {
            console.log(error);

            recognitionRef.current = null;
            setIsListening(false);
            setSpeechError("Không thể bắt đầu nhận dạng giọng nói.");
        }

        
    }

    function stopListening()
    {
        recognitionRef.current?.stop();
    }

    //
    useEffect(() =>
    {
        return () =>
        {
            const recognition = recognitionRef.current;

            if(recognition != null)
            {
                recognition.onresult = null;
                recognition.onend = null;
                recognition.onerror = null;

                recognitionRef.current = null;

                recognition.abort();
            }
        };

    }, []);


    return {
        isSupported,
        isListening,
        speechError,
        startListening,
        stopListening
    };
}