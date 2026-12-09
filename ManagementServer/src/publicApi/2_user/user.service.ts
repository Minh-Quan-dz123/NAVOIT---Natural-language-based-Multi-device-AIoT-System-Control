import { ForbiddenException, Injectable, InternalServerErrorException, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Role } from "../../../generated/prisma/enums";
import { UpdateProfileDto } from "./dto/updateProfile.dto";
import { UpdatePasswordDto } from "./dto/updatePassword.dto";
import * as b from 'bcrypt';

@Injectable()
export class UserService
{
    constructor(private readonly prismaService: PrismaService){}
    
    // 0. helper
    async checkUserById(id: number): Promise<boolean>
    {
        const user = await this.prismaService.user.findUnique({
            where: {id: id},
            select: {id: true}
        });
        if(!user) return false;
        return true;
    }

    // 1. Lấy thông tin user theo id - jwt, admin
    // GET /user/{id}
    async getUserById(idParam: number, idJwt: number, role: Role)
    {
        if((role === Role.user) && (idParam != idJwt)) throw new ForbiddenException("Bạn không có quyền truy cập thông tin người khác");
        // nếu là admin thì tức là đang muốn lấy theo idParam
        const user = await this.prismaService.user.findUnique({
            where: {
                id: (role === Role.admin)? idParam: idJwt,
            },
            omit: {password: true},
        })

        if(!user) throw new NotFoundException("Không tìm thấy user này");
        return user;

    }

    // 2. Lấy danh sách user - admin
    // GET /user/
    async getAll(role: Role)
    {
        if(role === Role.admin) 
        {
            return await this.prismaService.user.findMany({
                omit: {password: true} // né cái này   
            });
        }
        throw new ForbiddenException("Không có quyền truy cập");
    }


    // 3. xóa user  - jwt, admin
    // DELETE /user/{id}
    async delete(idParam: number, idJwt: number, role: Role)
    {
        if((role === Role.user) && (idParam != idJwt)) throw new ForbiddenException("Bạn không có quyền truy cập thông tin người khác");
        return await this.prismaService.user.delete({
            where: { id: (role === Role.admin)? idParam: idJwt},
            omit: {password: true},
        })
    }

    // 4. thay đổi thông tin tài khoản - username, phone - jwt , admin
    // PATCH /user/profile/{id}
    async updateProfile(idParam: number, idJwt: number, role: Role, dto: UpdateProfileDto)
    {
        if((role === Role.user) && (idParam != idJwt)) throw new ForbiddenException("Bạn không có quyền truy cập thông tin người khác");

        // B1, check user tồn tại
        const user = await this.prismaService.user.findUnique({
            where: { id: (role === Role.admin)? idParam: idJwt}
        })
        if(!user) 
        {
            throw role === Role.admin ? new NotFoundException("Ko tìm thấy user này"):  new ForbiddenException("Không có quyền truy cập");
        }
        
        // tồn tại thì update
        return await this.prismaService.user.update({
            where: {id: user.id},
            data: {
                username: (dto.username != null) ? dto.username: user.username,
                phone: (dto.phone != null) ? dto.phone: user.phone,
            },
            select: {
                id: true,
                username: true,
                phone: true,
                role: true,
            }
        })
        
    }

    // 5. thay đổi password - jwt (chỉ người sở hữu)
    // PATCH /user/password
    async updatePassword(idJwt: number, role: Role, dto : UpdatePasswordDto)
    {
        const user = await this.prismaService.user.findUnique({where: {id: idJwt}});
        if(!user) throw new ForbiddenException("Không có quyền truy cập");

        // b1 kiểm tra xem old password có đúng ko
        // b2 cứ thế lưu mk mới là đc
        const compa = await b.compare(dto.oldPassword, user.password);
        if(!compa) throw new UnauthorizedException("Mật khẩu không đúng");

        return await this.prismaService.user.update({
            where: {id: user.id},
            data: {
                password: await b.hash(dto.newPassword, 10),
            },
            select: {
                id: true,
                username: true,
                phone: true,
                role: true,
            }
        })
    }
}