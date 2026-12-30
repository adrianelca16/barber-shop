import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppointmentStatus, PaymentStatus, Role } from '@prisma/client';
import {
  formatTime12h,
  generateAppointmentCode,
  minutesToTime,
  normalizePhone,
  rangesOverlap,
  timeToMinutes,
} from '../common/time.utils';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import {
  CreateAppointmentDto,
  CreateWalkInDto,
  ReportClientPaymentDto,
  UpdateAppointmentStatusDto,
  UpdateCourtesyDto,
  UpdatePaymentDto,
} from './dto';

@Injectable()
export class AppointmentsService {
  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
  ) {}

  private buildWhatsappUrl(apt: any, settings: any) {
    const phone = normalizePhone(
      apt.barber?.whatsapp || settings.whatsappNumber || '',
    );
    if (!phone) return null;

    const priceBsLine = settings.showBsCurrency
      ? ` / Bs. ${apt.priceBs.toFixed(2)} (Tasa BCV: ${apt.bcvRateAtBooking.toFixed(2)})`
      : '';
    const paymentLine =
      apt.paymentStatus && apt.paymentStatus !== PaymentStatus.UNPAID
        ? `• *Pago adelantado:* ${apt.paymentMethod || 'Reportado'}${
            apt.paymentReference ? ` (Ref: ${apt.paymentReference})` : ''
          }`
        : null;

    const message = [
      `Hola! Acabo de agendar mi cita en *${settings.shopName}* 💈`,
      `• *Código:* ${apt.code}`,
      `• *Barbero:* ${apt.barber?.displayName}`,
      `• *Servicio:* ${apt.service?.name}`,
      `• *Fecha:* ${apt.date}`,
      `• *Hora:* ${formatTime12h(apt.startTime)}`,
      `• *Precio:* ${settings.currencySymbol}${apt.priceUsd.toFixed(2)}${priceBsLine}`,
      ...(paymentLine ? [paymentLine] : []),
      `• *Cliente:* ${apt.clientName}`,
    ].join('\n');

    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  async create(dto: CreateAppointmentDto, user?: any) {
    const [barber, service, settings] = await Promise.all([
      this.prisma.barber.findUnique({ where: { id: dto.barberId } }),
      this.prisma.service.findUnique({ where: { id: dto.serviceId } }),
      this.prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    if (!barber || !barber.isActive) {
      throw new NotFoundException('Barbero no disponible');
    }
    if (!service || !service.isActive) {
      throw new NotFoundException('Servicio no disponible');
    }

    const durationMinutes = barber.useFixedDuration
      ? barber.averageServiceMinutes
      : service.durationMinutes;

    const startMin = timeToMinutes(dto.startTime);
    const endMin = startMin + durationMinutes;
    const endTime = minutesToTime(endMin);
    const now = new Date();

    const priceUsd = service.priceUsd;
    const bcvRateAtBooking = settings.bcvRate;
    const priceBs = Math.round(priceUsd * bcvRateAtBooking * 100) / 100;

    const appointment = await this.prisma.$transaction(async (tx) => {
      const [existingAppointments, otherLocks, timeOffs] = await Promise.all([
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
            ...(dto.sessionId ? { sessionId: { not: dto.sessionId } } : {}),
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
          'Lo sentimos, esa hora ya fue reservada. Por favor elige otro horario.',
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
        throw new ConflictException('Esa hora fue bloqueada por el barbero.');
      }

      const conflictLock = otherLocks.some((l) =>
        rangesOverlap(
          startMin,
          endMin,
          timeToMinutes(l.startTime),
          timeToMinutes(l.endTime),
        ),
      );
      if (conflictLock) {
        throw new ConflictException(
          'Otro cliente tiene esta hora en proceso de reserva.',
        );
      }

      const reportedPayment =
        dto.hasAdvancePayment ||
        !!dto.paymentReference?.trim() ||
        !!dto.paymentProofUrl?.trim();

      const created = await tx.appointment.create({
        data: {
          code: generateAppointmentCode(),
          barberId: dto.barberId,
          serviceId: dto.serviceId,
          clientId: user?.role === Role.CLIENT ? user.id : null,
          clientName: dto.clientName.trim(),
          clientPhone: dto.clientPhone.trim(),
          clientEmail: dto.clientEmail?.trim().toLowerCase() || null,
          date: dto.date,
          startTime: dto.startTime,
          endTime,
          durationMinutes,
          priceUsd,
          bcvRateAtBooking,
          priceBs,
          status: AppointmentStatus.CONFIRMED,
          paymentStatus: reportedPayment
            ? PaymentStatus.PENDING_VERIFICATION
            : PaymentStatus.UNPAID,
          paymentMethod: reportedPayment
            ? dto.paymentMethod?.trim() || 'Pago Móvil'
            : null,
          paymentReference: reportedPayment
            ? dto.paymentReference?.trim() || null
            : null,
          paymentAmount: reportedPayment
            ? dto.paymentAmount ?? (dto.paymentCurrency === 'USD' ? priceUsd : priceBs)
            : null,
          paymentCurrency: reportedPayment
            ? dto.paymentCurrency || 'BS'
            : null,
          paymentProofUrl: reportedPayment
            ? dto.paymentProofUrl?.trim() || null
            : null,
          paidAt: reportedPayment ? new Date() : null,
          isWalkIn: false,
          notes: dto.notes?.trim() || null,
        },
        include: {
          barber: {
            select: {
              id: true,
              displayName: true,
              avatarUrl: true,
              whatsapp: true,
              paymentQrUrl: true,
              paymentInstructions: true,
            },
          },
          service: true,
        },
      });

      if (dto.sessionId) {
        await tx.slotLock.deleteMany({ where: { sessionId: dto.sessionId } });
      }

      return created;
    });

    this.realtime.emitSlotsUpdated(dto.barberId, dto.date, 'appointment_created');

    return {
      ...appointment,
      startTimeLabel: formatTime12h(appointment.startTime),
      endTimeLabel: formatTime12h(appointment.endTime),
      whatsappUrl: this.buildWhatsappUrl(appointment, settings),
    };
  }

  async createWalkIn(dto: CreateWalkInDto, user: any) {
    if (user.role === Role.BARBER && user.barberId !== dto.barberId) {
      throw new ForbiddenException('Solo puedes agendar citas en tu propia agenda');
    }

    const [barber, service, settings] = await Promise.all([
      this.prisma.barber.findUnique({ where: { id: dto.barberId } }),
      this.prisma.service.findUnique({ where: { id: dto.serviceId } }),
      this.prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    if (!barber) throw new NotFoundException('Barbero no encontrado');
    if (!service) throw new NotFoundException('Servicio no encontrado');

    const durationMinutes = barber.useFixedDuration
      ? barber.averageServiceMinutes
      : service.durationMinutes;

    const startMin = timeToMinutes(dto.startTime);
    const endMin = startMin + durationMinutes;
    const endTime = minutesToTime(endMin);

    const existingAppointments = await this.prisma.appointment.findMany({
      where: {
        barberId: dto.barberId,
        date: dto.date,
        status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED] },
      },
    });

    const conflict = existingAppointments.some((a) =>
      rangesOverlap(
        startMin,
        endMin,
        timeToMinutes(a.startTime),
        timeToMinutes(a.endTime),
      ),
    );
    if (conflict) {
      throw new ConflictException('Ya existe una cita confirmada en ese horario');
    }

    const priceUsd = service.priceUsd;
    const priceBs = Math.round(priceUsd * settings.bcvRate * 100) / 100;

    const created = await this.prisma.appointment.create({
      data: {
        code: generateAppointmentCode(),
        barberId: dto.barberId,
        serviceId: dto.serviceId,
        clientName: dto.clientName.trim(),
        clientPhone: dto.clientPhone?.trim() || 'Sin teléfono (Walk-in)',
        date: dto.date,
        startTime: dto.startTime,
        endTime,
        durationMinutes,
        priceUsd,
        bcvRateAtBooking: settings.bcvRate,
        priceBs,
        status: AppointmentStatus.CONFIRMED,
        isWalkIn: true,
        notes: dto.notes?.trim() || null,
      },
      include: {
        barber: { select: { id: true, displayName: true, avatarUrl: true, whatsapp: true } },
        service: true,
      },
    });

    this.realtime.emitSlotsUpdated(dto.barberId, dto.date, 'walkin_created');

    return {
      ...created,
      startTimeLabel: formatTime12h(created.startTime),
      endTimeLabel: formatTime12h(created.endTime),
    };
  }

  async findMyAppointments(user: any) {
    const settings = await this.prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const appointments = await this.prisma.appointment.findMany({
      where: {
        OR: [
          { clientId: user.id },
          ...(user.email
            ? [{ clientEmail: { equals: user.email, mode: 'insensitive' as const } }]
            : []),
        ],
      },
      orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
      include: {
        barber: {
          select: {
            id: true,
            displayName: true,
            nickname: true,
            avatarUrl: true,
            whatsapp: true,
            paymentQrUrl: true,
            paymentInstructions: true,
          },
        },
        service: true,
      },
    });

    return appointments.map((apt) => ({
      ...apt,
      startTimeLabel: formatTime12h(apt.startTime),
      endTimeLabel: formatTime12h(apt.endTime),
      whatsappUrl: this.buildWhatsappUrl(apt, settings),
    }));
  }

  async findByCode(code: string) {
    const settings = await this.prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const apt = await this.prisma.appointment.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: {
        barber: {
          select: {
            id: true,
            displayName: true,
            avatarUrl: true,
            whatsapp: true,
            paymentQrUrl: true,
            paymentInstructions: true,
          },
        },
        service: true,
      },
    });

    if (!apt) throw new NotFoundException('Cita no encontrada con ese código');

    return {
      ...apt,
      startTimeLabel: formatTime12h(apt.startTime),
      endTimeLabel: formatTime12h(apt.endTime),
      whatsappUrl: this.buildWhatsappUrl(apt, settings),
    };
  }

  async findAllAdmin(
    user: any,
    filters: {
      barberId?: string;
      date?: string;
      fromDate?: string;
      toDate?: string;
      status?: AppointmentStatus;
    },
  ) {
    const where: any = {};

    if (user.role === Role.BARBER) {
      where.barberId = user.barberId;
    } else if (filters.barberId) {
      where.barberId = filters.barberId;
    }

    if (filters.date) {
      where.date = filters.date;
    } else if (filters.fromDate || filters.toDate) {
      where.date = {
        ...(filters.fromDate ? { gte: filters.fromDate } : {}),
        ...(filters.toDate ? { lte: filters.toDate } : {}),
      };
    }

    if (filters.status) {
      where.status = filters.status;
    }

    const appointments = await this.prisma.appointment.findMany({
      where,
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      include: {
        barber: { select: { id: true, displayName: true, avatarUrl: true } },
        service: true,
      },
    });

    return appointments.map((apt) => ({
      ...apt,
      startTimeLabel: formatTime12h(apt.startTime),
      endTimeLabel: formatTime12h(apt.endTime),
    }));
  }

  async updateStatus(
    id: string,
    dto: UpdateAppointmentStatusDto,
    user: any,
  ) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Cita no encontrada');

    if (user.role === Role.BARBER && existing.barberId !== user.barberId) {
      throw new ForbiddenException('Solo puedes gestionar citas de tu agenda');
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: dto.status },
      include: {
        barber: { select: { id: true, displayName: true, avatarUrl: true } },
        service: true,
      },
    });

    this.realtime.emitSlotsUpdated(
      existing.barberId,
      existing.date,
      'appointment_status_changed',
    );

    return {
      ...updated,
      startTimeLabel: formatTime12h(updated.startTime),
      endTimeLabel: formatTime12h(updated.endTime),
    };
  }

  async reportPaymentByCode(code: string, dto: ReportClientPaymentDto) {
    const existing = await this.prisma.appointment.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
    if (!existing) throw new NotFoundException('Cita no encontrada');

    const settings = await this.prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const currency = dto.paymentCurrency || 'BS';
    const amount =
      dto.paymentAmount !== undefined
        ? dto.paymentAmount
        : currency === 'USD'
          ? existing.priceUsd
          : existing.priceBs;

    const updated = await this.prisma.appointment.update({
      where: { id: existing.id },
      data: {
        paymentStatus: PaymentStatus.PENDING_VERIFICATION,
        paymentMethod: dto.paymentMethod?.trim() || 'Pago Móvil',
        paymentReference: dto.paymentReference.trim(),
        paymentAmount: amount,
        paymentCurrency: currency,
        paymentProofUrl: dto.paymentProofUrl?.trim() || existing.paymentProofUrl,
        paidAt: new Date(),
      },
      include: {
        barber: {
          select: {
            id: true,
            displayName: true,
            avatarUrl: true,
            whatsapp: true,
            paymentQrUrl: true,
            paymentInstructions: true,
          },
        },
        service: true,
      },
    });

    this.realtime.emitSlotsUpdated(
      existing.barberId,
      existing.date,
      'appointment_payment_reported',
    );

    return {
      ...updated,
      startTimeLabel: formatTime12h(updated.startTime),
      endTimeLabel: formatTime12h(updated.endTime),
      whatsappUrl: this.buildWhatsappUrl(updated, settings),
    };
  }

  async updatePayment(id: string, dto: UpdatePaymentDto, user: any) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Cita no encontrada');

    if (user.role === Role.BARBER && existing.barberId !== user.barberId) {
      throw new ForbiddenException('Solo puedes gestionar pagos de tus citas');
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: {
        paymentStatus: dto.paymentStatus,
        ...(dto.paymentMethod !== undefined
          ? { paymentMethod: dto.paymentMethod?.trim() || null }
          : {}),
        ...(dto.paymentReference !== undefined
          ? { paymentReference: dto.paymentReference?.trim() || null }
          : {}),
        ...(dto.paymentAmount !== undefined
          ? { paymentAmount: dto.paymentAmount }
          : {}),
        ...(dto.paymentCurrency !== undefined
          ? { paymentCurrency: dto.paymentCurrency }
          : {}),
        ...(dto.paymentProofUrl !== undefined
          ? { paymentProofUrl: dto.paymentProofUrl?.trim() || null }
          : {}),
        paidAt:
          dto.paymentStatus === PaymentStatus.PAID ||
          dto.paymentStatus === PaymentStatus.PENDING_VERIFICATION
            ? existing.paidAt || new Date()
            : null,
      },
      include: {
        barber: { select: { id: true, displayName: true, avatarUrl: true } },
        service: true,
      },
    });

    this.realtime.emitSlotsUpdated(
      existing.barberId,
      existing.date,
      'appointment_payment_updated',
    );

    return {
      ...updated,
      startTimeLabel: formatTime12h(updated.startTime),
      endTimeLabel: formatTime12h(updated.endTime),
    };
  }

  async updateCourtesy(id: string, dto: UpdateCourtesyDto, user: any) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Cita no encontrada');

    if (user.role === Role.BARBER && existing.barberId !== user.barberId) {
      throw new ForbiddenException('Solo puedes agregar cortesías a tus propias citas');
    }

    const discount = dto.isCourtesy
      ? Math.min(existing.priceUsd, Math.max(0, dto.courtesyDiscount ?? 0))
      : 0;

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: {
        isCourtesy: dto.isCourtesy,
        courtesyNote: dto.isCourtesy ? dto.courtesyNote?.trim() || 'Cortesía del barbero' : null,
        courtesyDiscount: discount,
      },
      include: {
        barber: { select: { id: true, displayName: true, avatarUrl: true } },
        service: true,
      },
    });

    this.realtime.emitSlotsUpdated(
      existing.barberId,
      existing.date,
      'appointment_courtesy_updated',
    );

    return {
      ...updated,
      startTimeLabel: formatTime12h(updated.startTime),
      endTimeLabel: formatTime12h(updated.endTime),
    };
  }

  async cancelByClient(id: string, user: any) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Cita no encontrada');

    const ownsAppointment =
      existing.clientId === user.id ||
      (existing.clientEmail &&
        existing.clientEmail.toLowerCase() === user.email.toLowerCase());

    if (!ownsAppointment) {
      throw new ForbiddenException('No tienes permiso para cancelar esta cita');
    }

    if (existing.status !== AppointmentStatus.CONFIRMED) {
      throw new BadRequestException('Solo se pueden cancelar citas confirmadas');
    }

    const settings = await this.prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const [y, m, d] = existing.date.split('-').map(Number);
    const [hh, mm] = existing.startTime.split(':').map(Number);
    const aptDate = new Date(y, m - 1, d, hh, mm);
    const diffHours = (aptDate.getTime() - Date.now()) / (1000 * 60 * 60);

    if (diffHours < settings.cancelMinHours) {
      throw new BadRequestException(
        `Las citas solo pueden cancelarse con al menos ${settings.cancelMinHours} horas de anticipación`,
      );
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: AppointmentStatus.CANCELLED },
    });

    this.realtime.emitSlotsUpdated(
      existing.barberId,
      existing.date,
      'appointment_cancelled',
    );

    return updated;
  }
}
