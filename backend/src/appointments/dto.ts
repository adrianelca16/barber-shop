import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { AppointmentStatus, PaymentStatus } from '@prisma/client';

export class CreateAppointmentDto {
  @IsString()
  barberId: string;

  @IsString()
  serviceId: string;

  @IsString()
  date: string; // YYYY-MM-DD

  @IsString()
  startTime: string; // HH:mm

  @IsString()
  @MinLength(2)
  clientName: string;

  @IsString()
  @MinLength(6)
  clientPhone: string;

  @IsOptional()
  @IsEmail()
  clientEmail?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsBoolean()
  hasAdvancePayment?: boolean;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  paymentReference?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  paymentAmount?: number;

  @IsOptional()
  @IsString()
  paymentCurrency?: string;

  @IsOptional()
  @IsString()
  paymentProofUrl?: string;
}

export class CreateWalkInDto {
  @IsString()
  barberId: string;

  @IsString()
  serviceId: string;

  @IsString()
  date: string;

  @IsString()
  startTime: string;

  @IsString()
  @MinLength(2)
  clientName: string;

  @IsOptional()
  @IsString()
  clientPhone?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateAppointmentStatusDto {
  @IsEnum(AppointmentStatus)
  status: AppointmentStatus;
}

export class ReportClientPaymentDto {
  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsString()
  @MinLength(3)
  paymentReference: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  paymentAmount?: number;

  @IsOptional()
  @IsString()
  paymentCurrency?: string;

  @IsOptional()
  @IsString()
  paymentProofUrl?: string;
}

export class UpdatePaymentDto {
  @IsEnum(PaymentStatus)
  paymentStatus: PaymentStatus;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  paymentReference?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  paymentAmount?: number;

  @IsOptional()
  @IsString()
  paymentCurrency?: string;

  @IsOptional()
  @IsString()
  paymentProofUrl?: string;
}

export class UpdateCourtesyDto {
  @IsBoolean()
  isCourtesy: boolean;

  @IsOptional()
  @IsString()
  courtesyNote?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  courtesyDiscount?: number;
}
