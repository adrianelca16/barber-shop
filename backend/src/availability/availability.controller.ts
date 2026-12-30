import { Controller, Get, Query } from '@nestjs/common';
import { AvailabilityService } from './availability.service';

@Controller('availability')
export class AvailabilityController {
  constructor(private availabilityService: AvailabilityService) {}

  @Get()
  getAvailability(
    @Query('barberId') barberId: string,
    @Query('date') date: string,
    @Query('serviceId') serviceId?: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.availabilityService.getAvailability({
      barberId,
      date,
      serviceId,
      sessionId,
    });
  }
}
