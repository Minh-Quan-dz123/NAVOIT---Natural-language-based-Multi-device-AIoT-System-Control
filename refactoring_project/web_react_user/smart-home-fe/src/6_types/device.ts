import type { TagGroup } from "./taggroup";

export interface Device
{
    id: number,
    gpio: number | null,
    description: string | null,
    deviceName: string | null,
    createAt: string,
    updateAt: string,
    bindingStatus: "unbind" | "pending" | "binded",
    pendingCommandId: string | null,
    userId: number,
    microcontrollerId: number | null,
    deviceTypeId: number
}

export interface DeviceType
{
    id: number;
    typeName: string;
    allowedStatuses: string[];
}

export interface Schedule
{
    id: number,
    action: string,
    delay: number | null,
    duration: number | null,
    scheduledStartAt: number | null,
    scheduledEndAt: number | null,
    expiresAt: number | null,
    createAt: string,
    updatedAt: string,
    deviceId: number
}

export interface CatalogDevice extends Device
{
    deviceType: DeviceType,
    tagGroups: TagGroup[],
    schedule: Schedule | null
}