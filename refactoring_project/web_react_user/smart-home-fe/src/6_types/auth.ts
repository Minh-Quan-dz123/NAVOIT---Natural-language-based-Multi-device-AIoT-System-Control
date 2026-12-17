import type { UserCatalog } from "./user";
export interface AuthContextType
{
    userCatalog: UserCatalog|null,
    access_token: string|null,
    isAuthorized: boolean,
}