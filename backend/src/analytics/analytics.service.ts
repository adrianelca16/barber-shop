import { Injectable } from '@nestjs/common';
import { AppointmentStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getSummary(user: any) {
    const now = new Date();
    const formatDate = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;

    const todayStr = formatDate(now);
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 6);
    const weekStartStr = formatDate(weekStart);

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthStartStr = formatDate(monthStart);

    const barberFilter =
      user.role === Role.BARBER && user.barberId
        ? { id: user.barberId }
        : {};

    const [barbers, appointments, settings] = await Promise.all([
      this.prisma.barber.findMany({
        where: barberFilter,
        orderBy: { sortOrder: 'asc' },
        select: { id: true, displayName: true, avatarUrl: true, nickname: true },
      }),
      this.prisma.appointment.findMany({
        where: {
          ...(user.role === Role.BARBER && user.barberId
            ? { barberId: user.barberId }
            : {}),
          date: { gte: monthStartStr },
        },
      }),
      this.prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    const activeStatuses: AppointmentStatus[] = [
      AppointmentStatus.CONFIRMED,
      AppointmentStatus.COMPLETED,
    ];

    const todayAppointments = appointments.filter((a) => a.date === todayStr);
    const weekAppointments = appointments.filter((a) => a.date >= weekStartStr);

    const sumUsd = (list: typeof appointments) =>
      Math.round(
        list
          .filter((a) => activeStatuses.includes(a.status))
          .reduce(
            (s, a) => s + Math.max(0, a.priceUsd - (a.isCourtesy ? a.courtesyDiscount : 0)),
            0,
          ) * 100,
      ) / 100;

    const todayRevenueUsd = sumUsd(todayAppointments);
    const weekRevenueUsd = sumUsd(weekAppointments);
    const monthRevenueUsd = sumUsd(appointments);

    const byBarber = barbers.map((b) => {
      const bMonth = appointments.filter((a) => a.barberId === b.id);
      const bToday = bMonth.filter((a) => a.date === todayStr);
      const bWeek = bMonth.filter((a) => a.date >= weekStartStr);
      const revWeekUsd = sumUsd(bWeek);
      const revTodayUsd = sumUsd(bToday);
      const revMonthUsd = sumUsd(bMonth);

      return {
        barberId: b.id,
        displayName: b.displayName,
        nickname: b.nickname,
        avatarUrl: b.avatarUrl,
        todayCount: bToday.filter((a) => activeStatuses.includes(a.status)).length,
        weekCount: bWeek.filter((a) => activeStatuses.includes(a.status)).length,
        completedCount: bMonth.filter((a) => a.status === AppointmentStatus.COMPLETED)
          .length,
        cancelledCount: bMonth.filter((a) => a.status === AppointmentStatus.CANCELLED)
          .length,
        todayRevenueUsd: revTodayUsd,
        todayRevenueBs: Math.round(revTodayUsd * settings.bcvRate * 100) / 100,
        weekRevenueUsd: revWeekUsd,
        weekRevenueBs: Math.round(revWeekUsd * settings.bcvRate * 100) / 100,
        monthRevenueUsd: revMonthUsd,
        monthRevenueBs: Math.round(revMonthUsd * settings.bcvRate * 100) / 100,
      };
    });

    return {
      bcvRate: settings.bcvRate,
      bcvRateUpdatedAt: settings.bcvRateUpdatedAt,
      today: {
        total: todayAppointments.filter((a) => activeStatuses.includes(a.status))
          .length,
        completed: todayAppointments.filter(
          (a) => a.status === AppointmentStatus.COMPLETED,
        ).length,
        cancelled: todayAppointments.filter(
          (a) => a.status === AppointmentStatus.CANCELLED,
        ).length,
        revenueUsd: todayRevenueUsd,
        revenueBs: Math.round(todayRevenueUsd * settings.bcvRate * 100) / 100,
      },
      week: {
        total: weekAppointments.filter((a) => activeStatuses.includes(a.status))
          .length,
        revenueUsd: weekRevenueUsd,
        revenueBs: Math.round(weekRevenueUsd * settings.bcvRate * 100) / 100,
      },
      month: {
        total: appointments.filter((a) => activeStatuses.includes(a.status)).length,
        revenueUsd: monthRevenueUsd,
        revenueBs: Math.round(monthRevenueUsd * settings.bcvRate * 100) / 100,
      },
      byBarber,
    };
  }
}
