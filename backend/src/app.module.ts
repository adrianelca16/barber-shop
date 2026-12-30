import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { RealtimeModule } from './realtime/realtime.module';
import { ExchangeRateModule } from './exchange-rate/exchange-rate.module';
import { SettingsModule } from './settings/settings.module';
import { BarbersModule } from './barbers/barbers.module';
import { ServicesModule } from './services/services.module';
import { AvailabilityModule } from './availability/availability.module';
import { LocksModule } from './locks/locks.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { UploadsModule } from './uploads/uploads.module';
import { MembershipsModule } from './memberships/memberships.module';
import { HealthController } from './health/health.controller';

@Module({
  controllers: [HealthController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    RealtimeModule,
    AuthModule,
    ExchangeRateModule,
    SettingsModule,
    BarbersModule,
    ServicesModule,
    AvailabilityModule,
    LocksModule,
    AppointmentsModule,
    AnalyticsModule,
    UploadsModule,
    MembershipsModule,
  ],
})
export class AppModule {}
