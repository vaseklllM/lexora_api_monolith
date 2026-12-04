import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class MoveFolderResponseDto {
  @ApiProperty({
    example: 'Folder moved successfully',
    description: 'Message about moved folder',
  })
  @IsString()
  @IsNotEmpty()
  message: string;
}
