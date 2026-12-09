import { Module } from '@nestjs/common';
import { ConfigModule} from '@nestjs/config'
import * as Joi from 'joi';

import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        // server, database
        PORT: Joi.number().port().default(3000),
        DATABASE_URL:  Joi.string().required(),

        // jwt
        JWT_ALGORITHM: Joi.string().required(),
        JWT_PRIVATE_KEY_PATH: Joi.string().required(),
        JWT_PUBLIC_KEY_PATH: Joi.string().required(),
        JWT_EXPIRES_IN: Joi.number(),
        WT_ISSUER: Joi.string(),

        // internal key
        INTERNAL_KEY: Joi.string().min(32).required(),
        NLP_SERVER_URL: Joi.string(),
      }),

      validationOptions: {
        libraryOptions: 
        {  // phiên bản joi này cần có thêm cái này
          allowUnknown: true, // Cho phép xuất hiện các thuộc tính không có trong schema.
          abortEarly: false,  // Không dừng ngay ở lỗi đầu tiên, mà thu thập nhiều lỗi để báo cùng lúc.
        }
      }
    }),
    
    PrismaModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}


// Phương thức	  Mục đích	Vị trí sử dụng
// forRoot()	    Khởi tạo và cấu hình chung	Thường ở AppModule
// forFeature()	  Đăng ký thành phần hoặc cấu hình riêng cho từng module nghiệp vụ	UserModule, DeviceModule,...
// forRootAsync()	Khởi tạo cấu hình thông qua Dependency Injection, hỗ trợ bất đồng bộ	Thường ở AppModule
// forFeatureAsync()	Đăng ký thành phần riêng thông qua cấu hình bất đồng bộ	Module nghiệp vụ, nếu thư viện hỗ trợ