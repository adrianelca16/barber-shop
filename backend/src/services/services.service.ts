import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServiceDto, UpdateServiceDto } from './dto';

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  async findAll(includeInactive = false) {
    const [services, settings] = await Promise.all([
      this.prisma.service.findMany({
        where: includeInactive ? {} : { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.shopSettings.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    return services.map((s) => ({
      ...s,
      priceBs: Math.round(s.priceUsd * settings.bcvRate * 100) / 100,
      bcvRate: settings.bcvRate,
    }));
  }

  async create(dto: CreateServiceDto) {
    const count = await this.prisma.service.count();
    return this.prisma.service.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || '',
        durationMinutes: dto.durationMinutes,
        priceUsd: dto.priceUsd,
        isActive: dto.isActive ?? true,
        sortOrder: count + 1,
      },
    });
  }

  async update(id: string, dto: UpdateServiceDto) {
    const existing = await this.prisma.service.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Servicio no encontrado');
    return this.prisma.service.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.service.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Servicio no encontrado');
    const appointmentCount = await this.prisma.appointment.count({
      where: { serviceId: id },
    });
    if (appointmentCount > 0) {
      return this.prisma.service.update({
        where: { id },
        data: { isActive: false },
      });
    }
    return this.prisma.service.delete({ where: { id } });
  }
}
