import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class MoveFolderDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Id of the folder to move',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  folderId: string;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Target parent folder id. Omit to move the folder to the root',
    required: false,
  })
  @IsString()
  @IsOptional()
  @IsUUID('4')
  toFolderId?: string;
}
