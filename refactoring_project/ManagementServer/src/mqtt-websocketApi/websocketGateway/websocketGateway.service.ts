import { JwtService } from '@nestjs/jwt';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket} from 'socket.io';


@WebSocketGateway({
    cors: {
        origin: "http://localhost:5173",
    },
})
export class WebSocketGatewayCustom
{
    @WebSocketServer()
    server!: Server;

    constructor(private readonly jwtService: JwtService) {}

    // 1. overide hàm mặc định khi 1 client kết nối tới
    async handleConnection(client: Socket)
    {
        // nó thật ra là 1 request http, nên ta lấy được access_token, sau đó
        // verify bằng jwtService (được cấu hình ở AuthModule)
        // nếu oke thì lấy userId từ payload
        // join
        try
        {
            // verify
            const token = client.handshake.auth.token;
            const payload = await this.jwtService.verifyAsync(token);
            const userId = payload.sub;
            if(!Number.isInteger(userId))
            {
                client.disconnect();
                return;
            }

            // join
            client.data.userId = userId;
            await client.join(`user_${userId}`);

            console.log("Một user đã kết nối:", userId);
            client.emit("ready", {userId});
        }
        catch(error)
        {
            client.disconnect();
        }
    }

    // 2. override hàm disconect
    handleDisconnect(client: Socket)
    {
        console.log("User disconnected:", client.data.userId);
    }

    // 3. Server chủ động gửi dữ liệu tới User
    sendToUser(userId: number, event: string, payload: object)
    {
        this.server.to(`user_${userId}`).emit(event, payload);
    }
}
