import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  shopName?: string;

  @IsOptional()
  @IsString()
  tagline?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  whatsappNumber?: string;

  @IsOptional()
  @IsString()
  currencySymbol?: string;

  @IsOptional()
  @IsBoolean()
  showBsCurrency?: boolean;

  @IsOptional()
  @IsBoolean()
  bcvAutoSync?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  bcvRate?: number;

  @IsOptional()
  @IsString()
  timeFormat?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  lockDurationMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(48)
  cancelMinHours?: number;
}
