import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AppointmentStatus, Role } from '@prisma/client';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AppointmentsService } from './appointments.service';
import {
  CreateAppointmentDto,
  CreateWalkInDto,
  ReportClientPaymentDto,
  UpdateAppointmentStatusDto,
  UpdateCourtesyDto,
  UpdatePaymentDto,
} from './dto';

@Controller('appointments')
export class AppointmentsController {
  constructor(private appointmentsService: AppointmentsService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Post()
  create(@Body() dto: CreateAppointmentDto, @Req() req: any) {
    return this.appointmentsService.create(dto, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Post('walk-in')
  createWalkIn(@Body() dto: CreateWalkInDto, @Req() req: any) {
    return this.appointmentsService.createWalkIn(dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('my')
  findMy(@Req() req: any) {
    return this.appointmentsService.findMyAppointments(req.user);
  }

  @Get('code/:code')
  findByCode(@Param('code') code: string) {
    return this.appointmentsService.findByCode(code);
  }

  @Patch('code/:code/payment')
  reportPaymentByCode(
    @Param('code') code: string,
    @Body() dto: ReportClientPaymentDto,
  ) {
    return this.appointmentsService.reportPaymentByCode(code, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Get()
  findAllAdmin(
    @Req() req: any,
    @Query('barberId') barberId?: string,
    @Query('date') date?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('status') status?: AppointmentStatus,
  ) {
    return this.appointmentsService.findAllAdmin(req.user, {
      barberId,
      date,
      fromDate,
      toDate,
      status,
    });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAppointmentStatusDto,
    @Req() req: any,
  ) {
    return this.appointmentsService.updateStatus(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Patch(':id/payment')
  updatePayment(
    @Param('id') id: string,
    @Body() dto: UpdatePaymentDto,
    @Req() req: any,
  ) {
    return this.appointmentsService.updatePayment(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Patch(':id/courtesy')
  updateCourtesy(
    @Param('id') id: string,
    @Body() dto: UpdateCourtesyDto,
    @Req() req: any,
  ) {
    return this.appointmentsService.updateCourtesy(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/cancel')
  cancelByClient(@Param('id') id: string, @Req() req: any) {
    return this.appointmentsService.cancelByClient(id, req.user);
  }
}
