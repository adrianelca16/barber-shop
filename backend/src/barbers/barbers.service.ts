import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { calculateDailyCapacity } from '../common/time.utils';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import {
  AddGalleryImageDto,
  CreateBarberDto,
  CreateTimeOffDto,
  UpdateBarberDto,
  UpdateSchedulesDto,
} from './dto';

@Injectable()
export class BarbersService {
  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
  ) {}

  private attachCapacity(barber: any) {
    const schedulesWithCapacity = (barber.schedules || [])
      .sort((a: any, b: any) => a.dayOfWeek - b.dayOfWeek)
      .map((s: any) => ({
        ...s,
        capacity: calculateDailyCapacity({
          isWorking: s.isWorking,
          startTime: s.startTime,
          endTime: s.endTime,
          breakStart: s.breakStart,
          breakEnd: s.breakEnd,
          slotDurationMinutes: barber.averageServiceMinutes,
          bufferMinutes: barber.bufferMinutes,
        }),
      }));

    const weeklyMaxAppointments = schedulesWithCapacity.reduce(
      (sum: number, s: any) => sum + s.capacity.maxAppointments,
      0,
    );

    return {
      ...barber,
      schedules: schedulesWithCapacity,
      weeklyMaxAppointments,
    };
  }

  async findAll(includeInactive = false) {
    const barbers = await this.prisma.barber.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        user: { select: { id: true, email: true, role: true, phone: true } },
        galleryImages: { orderBy: { createdAt: 'desc' } },
        schedules: { orderBy: { dayOfWeek: 'asc' } },
      },
    });
    return barbers.map((b) => this.attachCapacity(b));
  }

  async findOne(id: string) {
    const barber = await this.prisma.barber.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, role: true, phone: true } },
        galleryImages: { orderBy: { createdAt: 'desc' } },
        schedules: { orderBy: { dayOfWeek: 'asc' } },
        timeOffs: { orderBy: [{ date: 'asc' }, { startTime: 'asc' }] },
      },
    });
    if (!barber) throw new NotFoundException('Barbero no encontrado');
    return this.attachCapacity(barber);
  }

  async create(dto: CreateBarberDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const count = await this.prisma.barber.count();

    const barber = await this.prisma.barber.create({
      data: {
        displayName: dto.displayName.trim(),
        nickname: dto.nickname?.trim() || null,
        bio: dto.bio?.trim() || '',
        specialty: dto.specialty?.trim() || 'Cortes clásicos y degradados',
        yearsExperience: dto.yearsExperience ?? 2,
        avatarUrl:
          dto.avatarUrl?.trim() ||
          'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=600&q=80',
        instagram: dto.instagram?.trim() || null,
        whatsapp: dto.whatsapp?.trim() || dto.phone?.trim() || null,
        paymentQrUrl: dto.paymentQrUrl?.trim() || null,
        paymentInstructions: dto.paymentInstructions?.trim() || null,
        averageServiceMinutes: dto.averageServiceMinutes ?? 35,
        bufferMinutes: dto.bufferMinutes ?? 5,
        useFixedDuration: dto.useFixedDuration ?? false,
        sortOrder: count + 1,
        user: {
          create: {
            name: dto.displayName.trim(),
            email,
            phone: dto.phone?.trim() || null,
            passwordHash,
            role: Role.BARBER,
          },
        },
        schedules: {
          create: Array.from({ length: 7 }, (_, day) => ({
            dayOfWeek: day,
            isWorking: day !== 0,
            startTime: '09:00',
            endTime: day === 6 ? '17:00' : '18:00',
            breakStart: '12:30',
            breakEnd: '13:30',
          })),
        },
      },
      include: {
        user: { select: { id: true, email: true, role: true, phone: true } },
        galleryImages: true,
        schedules: { orderBy: { dayOfWeek: 'asc' } },
      },
    });

    return this.attachCapacity(barber);
  }

  private assertCanManageBarber(user: any, barberId: string) {
    if (user.role === Role.ADMIN) return;
    if (user.role === Role.BARBER && user.barberId === barberId) return;
    throw new ForbiddenException('No tienes permiso para modificar este barbero');
  }

  async update(id: string, dto: UpdateBarberDto, user: any) {
    this.assertCanManageBarber(user, id);
    const updated = await this.prisma.barber.update({
      where: { id },
      data: dto,
      include: {
        user: { select: { id: true, email: true, role: true, phone: true } },
        galleryImages: { orderBy: { createdAt: 'desc' } },
        schedules: { orderBy: { dayOfWeek: 'asc' } },
      },
    });
    return this.attachCapacity(updated);
  }

  async updateSchedules(id: string, dto: UpdateSchedulesDto, user: any) {
    this.assertCanManageBarber(user, id);
    for (const item of dto.schedules) {
      await this.prisma.barberSchedule.upsert({
        where: {
          barberId_dayOfWeek: { barberId: id, dayOfWeek: item.dayOfWeek },
        },
        update: {
          isWorking: item.isWorking,
          startTime: item.startTime,
          endTime: item.endTime,
          breakStart: item.breakStart || null,
          breakEnd: item.breakEnd || null,
        },
        create: {
          barberId: id,
          dayOfWeek: item.dayOfWeek,
          isWorking: item.isWorking,
          startTime: item.startTime,
          endTime: item.endTime,
          breakStart: item.breakStart || null,
          breakEnd: item.breakEnd || null,
        },
      });
    }
    return this.findOne(id);
  }

  async addGalleryImage(id: string, dto: AddGalleryImageDto, user: any) {
    this.assertCanManageBarber(user, id);
    return this.prisma.barberGalleryImage.create({
      data: {
        barberId: id,
        imageUrl: dto.imageUrl.trim(),
        caption: dto.caption?.trim() || null,
      },
    });
  }

  async removeGalleryImage(barberId: string, imageId: string, user: any) {
    this.assertCanManageBarber(user, barberId);
    await this.prisma.barberGalleryImage.deleteMany({
      where: { id: imageId, barberId },
    });
    return { deleted: true };
  }

  async getTimeOffs(barberId: string, date?: string) {
    return this.prisma.barberTimeOff.findMany({
      where: {
        barberId,
        ...(date ? { date } : {}),
      },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  async createTimeOff(barberId: string, dto: CreateTimeOffDto, user: any) {
    this.assertCanManageBarber(user, barberId);
    const created = await this.prisma.barberTimeOff.create({
      data: {
        barberId,
        date: dto.date,
        startTime: dto.startTime,
        endTime: dto.endTime,
        reason: dto.reason?.trim() || 'Bloqueo manual',
      },
    });
    this.realtime.emitSlotsUpdated(barberId, dto.date, 'time_off_created');
    return created;
  }

  async deleteTimeOff(barberId: string, timeOffId: string, user: any) {
    this.assertCanManageBarber(user, barberId);
    const existing = await this.prisma.barberTimeOff.findFirst({
      where: { id: timeOffId, barberId },
    });
    if (!existing) throw new NotFoundException('Bloqueo no encontrado');

    await this.prisma.barberTimeOff.delete({ where: { id: timeOffId } });
    this.realtime.emitSlotsUpdated(barberId, existing.date, 'time_off_deleted');
    return { deleted: true };
  }
}
