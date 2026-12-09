import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Observable } from "rxjs";

@Injectable()
export class RoleGuard implements CanActivate
{
    constructor(private readonly reflector: Reflector){}
    
    canActivate(context: ExecutionContext): boolean 
    {
        // B1. lấy role từ context hiện tại
        // B2. lấy roles từ metadata của api
        // B3. kiểm tra role trong roles thì trả về true
        const request = context.switchToHttp().getRequest();
        const user = request.user;
        if(!user) return false;
        const roleFromReq = user.role;

        // role thì metadate của api
        const rolesMetadata = this.reflector.getAllAndOverride<string[]>(
            'roles',
            [context.getHandler(), context.getClass()] // ưu tiên handler trước
        )

        // so sánh
        if(!rolesMetadata || rolesMetadata.length === 0) return true;
        if(rolesMetadata.includes(roleFromReq)) return true;

        return false;
    }
}