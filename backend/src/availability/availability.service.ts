import { Injectable, NotFoundException } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import {
  formatTime12h,
  getDayOfWeekFromDateStr,
  minutesToTime,
  rangesOverlap,
  timeToMinutes,
} from '../common/time.utils';
import { PrismaService } from '../prisma/prisma.service';

export type SlotStatus =
  | 'AVAILABLE'
  | 'BOOKED'
  | 'LOCKED_BY_OTHER'
  | 'LOCKED_BY_ME'
  | 'BLOCKED'
  | 'PAST';

@Injectable()
export class AvailabilityService {
  constructor(private prisma: PrismaService) {}

  async getAvailability(params: {
    barberId: string;
    date: string;
    serviceId?: string;
    sessionId?: string;
  }) {
    const barber = await this.prisma.barber.findUnique({
      where: { id: params.barberId },
      include: { schedules: true },
    });

    if (!barber) {
      throw new NotFoundException('Barbero no encontrado');
    }

    let durationMinutes = barber.averageServiceMinutes;
    if (params.serviceId && !barber.useFixedDuration) {
      const service = await this.prisma.service.findUnique({
        where: { id: params.serviceId },
      });
      if (service) {
        durationMinutes = service.durationMinutes;
      }
    }

    const dayOfWeek = getDayOfWeekFromDateStr(params.date);
    const schedule = barber.schedules.find((s) => s.dayOfWeek === dayOfWeek);

    if (!schedule || !schedule.isWorking) {
      return {
        barberId: barber.id,
        date: params.date,
        isWorking: false,
        durationMinutes,
        bufferMinutes: barber.bufferMinutes,
        totalSlots: 0,
        availableSlots: 0,
        slots: [],
      };
    }

    const now = new Date();
    const [appointments, locks, timeOffs] = await Promise.all([
      this.prisma.appointment.findMany({
        where: {
          barberId: barber.id,
          date: params.date,
          status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED] },
        },
      }),
      this.prisma.slotLock.findMany({
        where: {
          barberId: barber.id,
          date: params.date,
          expiresAt: { gt: now },
        },
      }),
      this.prisma.barberTimeOff.findMany({
        where: {
          barberId: barber.id,
          date: params.date,
        },
      }),
    ]);

    const startMin = timeToMinutes(schedule.startTime);
    const endMin = timeToMinutes(schedule.endTime);
    const breakStartMin =
      schedule.breakStart && schedule.breakEnd
        ? timeToMinutes(schedule.breakStart)
        : -1;
    const breakEndMin =
      schedule.breakStart && schedule.breakEnd
        ? timeToMinutes(schedule.breakEnd)
        : -1;

    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0',
    )}-${String(now.getDate()).padStart(2, '0')}`;
    const currentMinOfDay = now.getHours() * 60 + now.getMinutes();

    const step = Math.max(5, durationMinutes + barber.bufferMinutes);
    const slots: Array<{
      startTime: string;
      endTime: string;
      label: string;
      status: SlotStatus;
      lockExpiresAt?: Date;
      lockId?: string;
    }> = [];

    let cursor = startMin;
    while (cursor + durationMinutes <= endMin) {
      const slotEnd = cursor + durationMinutes;

      if (
        breakStartMin !== -1 &&
        breakEndMin !== -1 &&
        rangesOverlap(cursor, slotEnd, breakStartMin, breakEndMin)
      ) {
        cursor = breakEndMin;
        continue;
      }

      const startTime = minutesToTime(cursor);
      const endTime = minutesToTime(slotEnd);
      let status: SlotStatus = 'AVAILABLE';
      let lockExpiresAt: Date | undefined;
      let lockId: string | undefined;

      const isBooked = appointments.some((apt) =>
        rangesOverlap(
          cursor,
          slotEnd,
          timeToMinutes(apt.startTime),
          timeToMinutes(apt.endTime),
        ),
      );

      const isBlocked = timeOffs.some((to) =>
        rangesOverlap(
          cursor,
          slotEnd,
          timeToMinutes(to.startTime),
          timeToMinutes(to.endTime),
        ),
      );

      const overlappingLock = locks.find((lk) =>
        rangesOverlap(
          cursor,
          slotEnd,
          timeToMinutes(lk.startTime),
          timeToMinutes(lk.endTime),
        ),
      );

      if (isBooked) {
        status = 'BOOKED';
      } else if (isBlocked) {
        status = 'BLOCKED';
      } else if (overlappingLock) {
        if (params.sessionId && overlappingLock.sessionId === params.sessionId) {
          status = 'LOCKED_BY_ME';
          lockId = overlappingLock.id;
        } else {
          status = 'LOCKED_BY_OTHER';
        }
        lockExpiresAt = overlappingLock.expiresAt;
      } else if (params.date < todayStr || (params.date === todayStr && cursor <= currentMinOfDay)) {
        status = 'PAST';
      }

      slots.push({
        startTime,
        endTime,
        label: formatTime12h(startTime),
        status,
        ...(lockExpiresAt ? { lockExpiresAt } : {}),
        ...(lockId ? { lockId } : {}),
      });

      cursor += step;
    }

    const availableSlots = slots.filter(
      (s) => s.status === 'AVAILABLE' || s.status === 'LOCKED_BY_ME',
    ).length;

    return {
      barberId: barber.id,
      date: params.date,
      isWorking: true,
      schedule: {
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        breakStart: schedule.breakStart,
        breakEnd: schedule.breakEnd,
      },
      durationMinutes,
      bufferMinutes: barber.bufferMinutes,
      totalSlots: slots.length,
      availableSlots,
      slots,
    };
  }
}
