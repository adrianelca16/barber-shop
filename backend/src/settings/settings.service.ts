import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { UpdateSettingsDto } from './dto';

@Injectable()
export class SettingsService {
  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
  ) {}

  async getSettings() {
    return this.prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
  }

  async updateSettings(dto: UpdateSettingsDto) {
    const existing = await this.getSettings();
    const data: any = { ...dto };
    if (dto.bcvRate !== undefined && dto.bcvRate !== existing.bcvRate) {
      data.bcvRateUpdatedAt = new Date();
      data.bcvLastError = null;
    }

    const updated = await this.prisma.shopSettings.update({
      where: { id: 1 },
      data,
    });

    if (dto.bcvRate !== undefined) {
      this.realtime.emitRateUpdated(updated.bcvRate, updated.bcvRateUpdatedAt);
    }
    return updated;
  }
}
