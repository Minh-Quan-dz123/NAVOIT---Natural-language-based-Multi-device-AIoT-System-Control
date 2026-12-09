import { IsNotEmpty, IsInt, Min } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class UpdateOwnerMicrocontrollerDto
{
    @ApiProperty({ example: 1, description: "ID của chủ sở hữu mới", minimum: 1 })
    @IsNotEmpty()
    @IsInt()
    @Min(1)
    newOwner!: number;
}