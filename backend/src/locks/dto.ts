import { IsOptional, IsString } from 'class-validator';

export class CreateLockDto {
  @IsString()
  barberId: string;

  @IsString()
  date: string; // YYYY-MM-DD

  @IsString()
  startTime: string; // HH:mm

  @IsOptional()
  @IsString()
  serviceId?: string;

  @IsString()
  sessionId: string;
}
