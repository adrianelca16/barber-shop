import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import axios from 'axios';
import * as cheerio from 'cheerio';
import * as https from 'https';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class ExchangeRateService implements OnModuleInit {
  private readonly logger = new Logger(ExchangeRateService.name);
  private readonly bcvUrl = 'https://www.bcv.org.ve/';

  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
  ) {}

  async onModuleInit() {
    // Non-blocking sync on startup so server starts immediately
    this.syncFromBcv().catch((err) => {
      this.logger.warn(`Initial BCV sync failed: ${err.message}`);
    });
  }

  // Sync automatically every 4 hours
  @Cron('0 */4 * * *')
  async scheduledSync() {
    const settings = await this.getOrCreateSettings();
    if (!settings.bcvAutoSync) return;
    await this.syncFromBcv();
  }

  async getCurrentRate() {
    const settings = await this.getOrCreateSettings();
    return {
      bcvRate: settings.bcvRate,
      bcvRateUpdatedAt: settings.bcvRateUpdatedAt,
      bcvAutoSync: settings.bcvAutoSync,
      showBsCurrency: settings.showBsCurrency,
      bcvLastError: settings.bcvLastError,
      source: this.bcvUrl,
    };
  }

  async syncFromBcv() {
    const settings = await this.getOrCreateSettings();
    try {
      const httpsAgent = new https.Agent({ rejectUnauthorized: false });
      const response = await axios.get<string>(this.bcvUrl, {
        httpsAgent,
        timeout: 12000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'es-VE,es;q=0.9,en;q=0.8',
        },
      });

      const rate = this.parseUsdRateFromHtml(response.data);
      if (!rate || Number.isNaN(rate) || rate <= 0) {
        throw new Error('No se pudo extraer la tasa USD del HTML del BCV');
      }

      const roundedRate = Math.round(rate * 10000) / 10000;
      const updated = await this.prisma.shopSettings.update({
        where: { id: settings.id },
        data: {
          bcvRate: roundedRate,
          bcvRateUpdatedAt: new Date(),
          bcvLastError: null,
        },
      });

      this.logger.log(`BCV USD rate updated: Bs. ${updated.bcvRate}`);
      this.realtime.emitRateUpdated(updated.bcvRate, updated.bcvRateUpdatedAt);

      return {
        success: true,
        bcvRate: updated.bcvRate,
        bcvRateUpdatedAt: updated.bcvRateUpdatedAt,
        bcvLastError: null,
        source: this.bcvUrl,
      };
    } catch (error: any) {
      const message = error?.message || 'Error conectando con bcv.org.ve';
      this.logger.warn(`BCV scraping error: ${message}`);

      await this.prisma.shopSettings.update({
        where: { id: settings.id },
        data: { bcvLastError: message },
      });

      return {
        success: false,
        bcvRate: settings.bcvRate,
        bcvRateUpdatedAt: settings.bcvRateUpdatedAt,
        bcvLastError: message,
        source: this.bcvUrl,
      };
    }
  }

  async setManualRate(rate: number) {
    const settings = await this.getOrCreateSettings();
    const roundedRate = Math.round(rate * 10000) / 10000;
    const updated = await this.prisma.shopSettings.update({
      where: { id: settings.id },
      data: {
        bcvRate: roundedRate,
        bcvRateUpdatedAt: new Date(),
        bcvLastError: null,
      },
    });
    this.realtime.emitRateUpdated(updated.bcvRate, updated.bcvRateUpdatedAt);
    return {
      bcvRate: updated.bcvRate,
      bcvRateUpdatedAt: updated.bcvRateUpdatedAt,
      bcvAutoSync: updated.bcvAutoSync,
      showBsCurrency: updated.showBsCurrency,
    };
  }

  private parseUsdRateFromHtml(html: string): number | null {
    const $ = cheerio.load(html);
    const candidates = [
      $('#dolar strong').first().text(),
      $('#dolar .centrado').first().text(),
      $('#dolar').text(),
    ];

    for (const raw of candidates) {
      const parsed = this.extractNumericRate(raw);
      if (parsed && parsed > 0) {
        return parsed;
      }
    }

    const regexMatch = html.match(/USD[\s\S]{0,250}?(\d{1,4}[.,]\d{2,8})/i);
    if (regexMatch?.[1]) {
      return this.extractNumericRate(regexMatch[1]);
    }

    return null;
  }

  private extractNumericRate(raw: string): number | null {
    if (!raw) return null;
    const match = raw.match(/\d{1,3}(?:\.\d{3})*,\d+|\d+,\d+|\d+\.\d+/);
    if (!match) return null;
    let text = match[0].trim();
    if (text.includes(',')) {
      text = text.replace(/\./g, '').replace(',', '.');
    }
    const num = parseFloat(text);
    return Number.isFinite(num) && num > 0 ? num : null;
  }

  private async getOrCreateSettings() {
    return this.prisma.shopSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
  }
}
