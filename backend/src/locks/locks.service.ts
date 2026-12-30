import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AppointmentStatus } from '@prisma/client';
import {
  minutesToTime,
  rangesOverlap,
  timeToMinutes,
} from '../common/time.utils';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateLockDto } from './dto';

@Injectable()
export class LocksService {
  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
  ) {}

  @Cron('*/15 * * * * *')
  async cleanupExpiredLocks() {
    const now = new Date();
    const expired = await this.prisma.slotLock.findMany({
      where: { expiresAt: { lte: now } },
      select: { id: true, barberId: true, date: true },
    });

    if (expired.length === 0) return;

    await this.prisma.slotLock.deleteMany({
      where: { id: { in: expired.map((e) => e.id) } },
    });

    const uniqueKeys = new Set(expired.map((e) => `${e.barberId}|${e.date}`));
    for (const key of uniqueKeys) {
      const [barberId, date] = key.split('|');
      this.realtime.emitSlotsUpdated(barberId, date, 'lock_expired');
    }
  }

  async createLock(dto: CreateLockDto) {
    const [barber, settings] = await Promise.all([
      this.prisma.barber.findUnique({ where: { id: dto.barberId } }),
      this.prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    if (!barber) {
      throw new NotFoundException('Barbero no encontrado');
    }

    let durationMinutes = barber.averageServiceMinutes;
    if (dto.serviceId && !barber.useFixedDuration) {
      const service = await this.prisma.service.findUnique({
        where: { id: dto.serviceId },
      });
      if (service) {
        durationMinutes = service.durationMinutes;
      }
    }

    const startMin = timeToMinutes(dto.startTime);
    const endMin = startMin + durationMinutes;
    const endTime = minutesToTime(endMin);
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + (settings.lockDurationMinutes || 5) * 60 * 1000,
    );

    const previousLocks = await this.prisma.slotLock.findMany({
      where: { sessionId: dto.sessionId },
      select: { barberId: true, date: true },
    });

    const lock = await this.prisma.$transaction(async (tx) => {
      // Remove expired locks and any prior lock held by this session
      await tx.slotLock.deleteMany({
        where: {
          OR: [{ expiresAt: { lte: now } }, { sessionId: dto.sessionId }],
        },
      });

      const [existingAppointments, existingLocks, timeOffs] = await Promise.all([
        tx.appointment.findMany({
          where: {
            barberId: dto.barberId,
            date: dto.date,
            status: {
              in: [AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED],
            },
          },
        }),
        tx.slotLock.findMany({
          where: {
            barberId: dto.barberId,
            date: dto.date,
            expiresAt: { gt: now },
          },
        }),
        tx.barberTimeOff.findMany({
          where: { barberId: dto.barberId, date: dto.date },
        }),
      ]);

      const conflictApt = existingAppointments.some((a) =>
        rangesOverlap(
          startMin,
          endMin,
          timeToMinutes(a.startTime),
          timeToMinutes(a.endTime),
        ),
      );
      if (conflictApt) {
        throw new ConflictException(
          'Esta hora ya fue reservada por otro cliente. Por favor elige otro horario.',
        );
      }

      const conflictTimeOff = timeOffs.some((t) =>
        rangesOverlap(
          startMin,
          endMin,
          timeToMinutes(t.startTime),
          timeToMinutes(t.endTime),
        ),
      );
      if (conflictTimeOff) {
        throw new ConflictException('Esta hora fue bloqueada por el barbero.');
      }

      const conflictLock = existingLocks.some((l) =>
        rangesOverlap(
          startMin,
          endMin,
          timeToMinutes(l.startTime),
          timeToMinutes(l.endTime),
        ),
      );
      if (conflictLock) {
        throw new ConflictException(
          'Otro cliente está reservando esta hora en este momento. Intenta con otra hora.',
        );
      }

      return tx.slotLock.create({
        data: {
          barberId: dto.barberId,
          date: dto.date,
          startTime: dto.startTime,
          endTime,
          sessionId: dto.sessionId,
          expiresAt,
        },
      });
    });

    // Notify previous dates if session moved from another slot
    for (const prev of previousLocks) {
      if (prev.barberId !== dto.barberId || prev.date !== dto.date) {
        this.realtime.emitSlotsUpdated(prev.barberId, prev.date, 'lock_released');
      }
    }
    this.realtime.emitSlotsUpdated(dto.barberId, dto.date, 'lock_created');

    return lock;
  }

  async releaseLock(lockId: string, sessionId?: string) {
    const existing = await this.prisma.slotLock.findUnique({
      where: { id: lockId },
    });
    if (!existing) return { released: false };
    if (sessionId && existing.sessionId !== sessionId) {
      return { released: false };
    }

    await this.prisma.slotLock.delete({ where: { id: lockId } });
    this.realtime.emitSlotsUpdated(
      existing.barberId,
      existing.date,
      'lock_released',
    );
    return { released: true };
  }

  async releaseSessionLocks(sessionId: string) {
    const locks = await this.prisma.slotLock.findMany({
      where: { sessionId },
      select: { id: true, barberId: true, date: true },
    });
    if (locks.length === 0) return { released: 0 };

    await this.prisma.slotLock.deleteMany({ where: { sessionId } });
    for (const l of locks) {
      this.realtime.emitSlotsUpdated(l.barberId, l.date, 'lock_released');
    }
    return { released: locks.length };
  }
}
