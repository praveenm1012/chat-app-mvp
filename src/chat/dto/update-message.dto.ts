import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class UpdateMessageDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  content?: string;
}
