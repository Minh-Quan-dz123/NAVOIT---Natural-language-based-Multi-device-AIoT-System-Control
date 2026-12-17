import type { Microcontroller } from "./microcontroller"
import type { CatalogDevice } from "./device"
import type { TagGroup } from "./taggroup"
export interface User 
{
    id: number,
    username: string,
    phone: string| null,
    role: "user"|"admin"|null,
    createAt: string|null,   
}

export interface UserCatalog extends User
{
    microcontrollers: Microcontroller[],
    devices: CatalogDevice[],
    taggroups: TagGroup[]
}