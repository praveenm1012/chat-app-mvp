import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class UpdateChatDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  name?: string;
}
