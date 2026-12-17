export interface Microcontroller
{
    id: number;
    macAddress: string;
    createAt: string|null;
    userId: number | null;
    microcontrollerTypeId: number;

    microcontrollerType: MicrocontrollerType
}
export interface MicrocontrollerType
{
    id: number,
    typeName: string,
}