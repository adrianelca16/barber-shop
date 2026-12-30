import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BarbersService } from './barbers.service';
import {
  AddGalleryImageDto,
  CreateBarberDto,
  CreateTimeOffDto,
  UpdateBarberDto,
  UpdateSchedulesDto,
} from './dto';

@Controller('barbers')
export class BarbersController {
  constructor(private barbersService: BarbersService) {}

  @Get()
  findAll() {
    return this.barbersService.findAll(false);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Get('all')
  findAllAdmin() {
    return this.barbersService.findAll(true);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.barbersService.findOne(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @Post()
  create(@Body() dto: CreateBarberDto) {
    return this.barbersService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBarberDto, @Req() req: any) {
    return this.barbersService.update(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Put(':id/schedules')
  updateSchedules(
    @Param('id') id: string,
    @Body() dto: UpdateSchedulesDto,
    @Req() req: any,
  ) {
    return this.barbersService.updateSchedules(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Post(':id/gallery')
  addGalleryImage(
    @Param('id') id: string,
    @Body() dto: AddGalleryImageDto,
    @Req() req: any,
  ) {
    return this.barbersService.addGalleryImage(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Delete(':id/gallery/:imageId')
  removeGalleryImage(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
    @Req() req: any,
  ) {
    return this.barbersService.removeGalleryImage(id, imageId, req.user);
  }

  @Get(':id/time-offs')
  getTimeOffs(@Param('id') id: string, @Query('date') date?: string) {
    return this.barbersService.getTimeOffs(id, date);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Post(':id/time-offs')
  createTimeOff(
    @Param('id') id: string,
    @Body() dto: CreateTimeOffDto,
    @Req() req: any,
  ) {
    return this.barbersService.createTimeOff(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Delete(':id/time-offs/:timeOffId')
  deleteTimeOff(
    @Param('id') id: string,
    @Param('timeOffId') timeOffId: string,
    @Req() req: any,
  ) {
    return this.barbersService.deleteTimeOff(id, timeOffId, req.user);
  }
}
