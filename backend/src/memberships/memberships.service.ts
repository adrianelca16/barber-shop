import { Injectable, NotFoundException } from '@nestjs/common';
import { MembershipStatus, Role } from '@prisma/client';
import { normalizePhone } from '../common/time.utils';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateMembershipPlanDto,
  CreatePaymentMethodDto,
  SubscribeMembershipDto,
  UpdateClientMembershipDto,
  UpdateMembershipPlanDto,
  UpdatePaymentMethodDto,
} from './dto';

@Injectable()
export class MembershipsService {
  constructor(private prisma: PrismaService) {}

  private async getSettings() {
    return this.prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
  }

  async findPlans(includeInactive = false) {
    const [plans, settings] = await Promise.all([
      this.prisma.membershipPlan.findMany({
        where: includeInactive ? {} : { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.getSettings(),
    ]);

    return plans.map((p) => ({
      ...p,
      priceBs: Math.round(p.priceUsd * settings.bcvRate * 100) / 100,
      bcvRate: settings.bcvRate,
    }));
  }

  async createPlan(dto: CreateMembershipPlanDto) {
    const count = await this.prisma.membershipPlan.count();
    return this.prisma.membershipPlan.create({
      data: {
        name: dto.name.trim(),
        description: dto.description.trim(),
        priceUsd: dto.priceUsd,
        durationDays: dto.durationDays,
        cutsIncluded: dto.cutsIncluded ?? null,
        benefits: dto.benefits?.trim() || '',
        isFeatured: dto.isFeatured ?? false,
        isActive: dto.isActive ?? true,
        sortOrder: count + 1,
      },
    });
  }

  async updatePlan(id: string, dto: UpdateMembershipPlanDto) {
    const existing = await this.prisma.membershipPlan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Plan de membresía no encontrado');

    return this.prisma.membershipPlan.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.priceUsd !== undefined ? { priceUsd: dto.priceUsd } : {}),
        ...(dto.durationDays !== undefined
          ? { durationDays: dto.durationDays }
          : {}),
        ...(dto.cutsIncluded !== undefined
          ? { cutsIncluded: dto.cutsIncluded }
          : {}),
        ...(dto.benefits !== undefined ? { benefits: dto.benefits.trim() } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async removePlan(id: string) {
    const existing = await this.prisma.membershipPlan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Plan de membresía no encontrado');

    const subsCount = await this.prisma.clientMembership.count({
      where: { planId: id },
    });
    if (subsCount > 0) {
      return this.prisma.membershipPlan.update({
        where: { id },
        data: { isActive: false },
      });
    }
    return this.prisma.membershipPlan.delete({ where: { id } });
  }

  async subscribe(dto: SubscribeMembershipDto, user?: any) {
    const [plan, settings] = await Promise.all([
      this.prisma.membershipPlan.findUnique({ where: { id: dto.planId } }),
      this.getSettings(),
    ]);

    if (!plan || !plan.isActive) {
      throw new NotFoundException('Membresía no disponible');
    }

    const priceBs = Math.round(plan.priceUsd * settings.bcvRate * 100) / 100;

    const created = await this.prisma.clientMembership.create({
      data: {
        planId: plan.id,
        clientId: user.id,
        clientName: dto.clientName.trim(),
        clientPhone: dto.clientPhone.trim(),
        clientEmail: dto.clientEmail?.trim().toLowerCase() || user.email || null,
        status: MembershipStatus.PENDING,
        cutsUsed: 0,
        cutsTotal: plan.cutsIncluded,
        priceUsd: plan.priceUsd,
        bcvRateAtSignup: settings.bcvRate,
        priceBs,
        paymentMethod: dto.paymentMethod?.trim() || null,
        paymentReference: dto.paymentReference?.trim() || null,
        paymentProofUrl: dto.paymentProofUrl?.trim() || null,
        notes: dto.notes?.trim() || null,
      },
      include: { plan: true },
    });

    const shopPhone = normalizePhone(settings.whatsappNumber);
    const whatsappUrl = shopPhone
      ? `https://wa.me/${shopPhone}?text=${encodeURIComponent(
          [
            `Hola! Quiero activar la membresía *${plan.name}* en *${settings.shopName}* 💈`,
            `• *Cliente:* ${created.clientName} (${created.clientPhone})`,
            `• *Precio:* ${settings.currencySymbol}${plan.priceUsd.toFixed(2)}${
              settings.showBsCurrency ? ` / Bs. ${priceBs.toFixed(2)}` : ''
            }`,
            ...(created.paymentReference
              ? [`• *Pago:* ${created.paymentMethod || 'Reportado'} (Ref: ${created.paymentReference})`]
              : []),
          ].join('\n'),
        )}`
      : null;

    return { ...created, whatsappUrl };
  }

  async findMyMemberships(user: any) {
    return this.prisma.clientMembership.findMany({
      where: {
        OR: [
          { clientId: user.id },
          ...(user.email
            ? [{ clientEmail: { equals: user.email, mode: 'insensitive' as const } }]
            : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
  }

  async findAllSubscriptions() {
    return this.prisma.clientMembership.findMany({
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
  }

  async updateSubscription(id: string, dto: UpdateClientMembershipDto) {
    const existing = await this.prisma.clientMembership.findUnique({
      where: { id },
      include: { plan: true },
    });
    if (!existing) throw new NotFoundException('Suscripción no encontrada');

    const data: any = {};
    if (dto.status !== undefined) {
      data.status = dto.status;
      if (dto.status === MembershipStatus.ACTIVE && !existing.startsAt) {
        const startsAt = new Date();
        const expiresAt = new Date(
          startsAt.getTime() + existing.plan.durationDays * 24 * 60 * 60 * 1000,
        );
        data.startsAt = startsAt;
        data.expiresAt = expiresAt;
      }
    }
    if (dto.cutsUsed !== undefined) data.cutsUsed = dto.cutsUsed;
    if (dto.notes !== undefined) data.notes = dto.notes.trim() || null;

    return this.prisma.clientMembership.update({
      where: { id },
      data,
      include: { plan: true },
    });
  }

  // Payment Methods (Admin-managed)
  async findPaymentMethods(includeInactive = false) {
    return this.prisma.paymentMethod.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createPaymentMethod(dto: CreatePaymentMethodDto) {
    const count = await this.prisma.paymentMethod.count();
    return this.prisma.paymentMethod.create({
      data: {
        name: dto.name.trim(),
        details: dto.details.trim(),
        qrUrl: dto.qrUrl?.trim() || null,
        currency: dto.currency || 'BS',
        requiresReference: dto.requiresReference ?? true,
        isActive: dto.isActive ?? true,
        sortOrder: count + 1,
      },
    });
  }

  async updatePaymentMethod(id: string, dto: UpdatePaymentMethodDto) {
    const existing = await this.prisma.paymentMethod.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Método de pago no encontrado');

    return this.prisma.paymentMethod.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.details !== undefined ? { details: dto.details.trim() } : {}),
        ...(dto.qrUrl !== undefined ? { qrUrl: dto.qrUrl?.trim() || null } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.requiresReference !== undefined
          ? { requiresReference: dto.requiresReference }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async removePaymentMethod(id: string) {
    const existing = await this.prisma.paymentMethod.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Método de pago no encontrado');
    return this.prisma.paymentMethod.delete({ where: { id } });
  }
}
