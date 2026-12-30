import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { IsNumber, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ExchangeRateService } from './exchange-rate.service';

class ManualRateDto {
  @IsNumber()
  @Min(0.01)
  bcvRate: number;
}

@Controller('exchange-rate')
export class ExchangeRateController {
  constructor(private exchangeRateService: ExchangeRateService) {}

  @Get()
  getRate() {
    return this.exchangeRateService.getCurrentRate();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Post('sync')
  syncNow() {
    return this.exchangeRateService.syncFromBcv();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Patch('manual')
  setManual(@Body() dto: ManualRateDto) {
    return this.exchangeRateService.setManualRate(dto.bcvRate);
  }
}
