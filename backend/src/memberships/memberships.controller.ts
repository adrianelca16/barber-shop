import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  CreateMembershipPlanDto,
  CreatePaymentMethodDto,
  SubscribeMembershipDto,
  UpdateClientMembershipDto,
  UpdateMembershipPlanDto,
  UpdatePaymentMethodDto,
} from './dto';
import { MembershipsService } from './memberships.service';

@Controller('memberships')
export class MembershipsController {
  constructor(private membershipsService: MembershipsService) {}

  @Get('plans')
  findPlans() {
    return this.membershipsService.findPlans(false);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Get('plans/all')
  findAllPlans() {
    return this.membershipsService.findPlans(true);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Post('plans')
  createPlan(@Body() dto: CreateMembershipPlanDto) {
    return this.membershipsService.createPlan(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Patch('plans/:id')
  updatePlan(@Param('id') id: string, @Body() dto: UpdateMembershipPlanDto) {
    return this.membershipsService.updatePlan(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Delete('plans/:id')
  removePlan(@Param('id') id: string) {
    return this.membershipsService.removePlan(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('subscribe')
  subscribe(@Body() dto: SubscribeMembershipDto, @Req() req: any) {
    return this.membershipsService.subscribe(dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('my')
  findMy(@Req() req: any) {
    return this.membershipsService.findMyMemberships(req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Get('subscriptions')
  findAllSubscriptions() {
    return this.membershipsService.findAllSubscriptions();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Patch('subscriptions/:id')
  updateSubscription(
    @Param('id') id: string,
    @Body() dto: UpdateClientMembershipDto,
  ) {
    return this.membershipsService.updateSubscription(id, dto);
  }

  // Payment Methods
  @Get('payment-methods')
  findPaymentMethods() {
    return this.membershipsService.findPaymentMethods(false);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Get('payment-methods/all')
  findAllPaymentMethods() {
    return this.membershipsService.findPaymentMethods(true);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Post('payment-methods')
  createPaymentMethod(@Body() dto: CreatePaymentMethodDto) {
    return this.membershipsService.createPaymentMethod(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Patch('payment-methods/:id')
  updatePaymentMethod(
    @Param('id') id: string,
    @Body() dto: UpdatePaymentMethodDto,
  ) {
    return this.membershipsService.updatePaymentMethod(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Delete('payment-methods/:id')
  removePaymentMethod(@Param('id') id: string) {
    return this.membershipsService.removePaymentMethod(id);
  }
}
