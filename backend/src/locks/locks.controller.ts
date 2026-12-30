import { Body, Controller, Delete, Param, Post, Query } from '@nestjs/common';
import { CreateLockDto } from './dto';
import { LocksService } from './locks.service';

@Controller('locks')
export class LocksController {
  constructor(private locksService: LocksService) {}

  @Post()
  createLock(@Body() dto: CreateLockDto) {
    return this.locksService.createLock(dto);
  }

  @Delete('session/:sessionId')
  releaseBySession(@Param('sessionId') sessionId: string) {
    return this.locksService.releaseSessionLocks(sessionId);
  }

  @Delete(':id')
  releaseLock(@Param('id') id: string, @Query('sessionId') sessionId?: string) {
    return this.locksService.releaseLock(id, sessionId);
  }
}
