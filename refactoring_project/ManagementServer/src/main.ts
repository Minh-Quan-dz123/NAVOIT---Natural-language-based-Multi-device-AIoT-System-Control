import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';

async function bootstrap() 
{
  const app = await NestFactory.create(AppModule);
  app.enableCors({
      origin: "http://localhost:5173",
  });
  // 1. thêm validate global
  app.useGlobalPipes(new ValidationPipe({whitelist: true, forbidNonWhitelisted: false, transform: true}));

  // 2. tạo swagger
  const swaggerDocument = new DocumentBuilder()
  .setTitle("Dự án Điều khiển đa thiết bị bằng ngôn ngữ tự nhiên")
  .addBearerAuth()
  .build()

  SwaggerModule.setup('api', app, () => SwaggerModule.createDocument(app, swaggerDocument));

  // 3. đăng ký Microservice cho MQTT - server này đóng vai trò là client để nhận được các gói tin từ Broker 
  const configService = app.get(ConfigService);

  app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.MQTT,
      options: {
        url: configService.getOrThrow<string>("MQTT_URL"),
        username: configService.getOrThrow<string>("MQTT_USERNAME"),
        password: configService.getOrThrow<string>("MQTT_PASSWORD"),
        clientId: configService.getOrThrow<string>("MQTT_CLIENT_ID"),

        clean: true,              // Broker không duy trì phiên kết nối cũ, các đăng ký topic và những message đang chờ của phiên đó, Nếu sử dụng false, cần giữ nguyên clientId giữa các lần kết nối.
        reconnectPeriod: 2000,    // Khoảng thời gian giữa các lần thử kết nối lại khi mất kết nối MQTT Broker.
        connectTimeout: 10000,    // Thời gian tối đa chờ Broker xác nhận kết nối.
      }
  })

  await app.startAllMicroservices();
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
