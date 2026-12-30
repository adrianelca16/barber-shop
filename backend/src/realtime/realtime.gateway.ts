import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class RealtimeGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('join:availability')
  handleJoinAvailability(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { barberId: string; date: string },
  ) {
    if (payload?.barberId && payload?.date) {
      const room = `availability:${payload.barberId}:${payload.date}`;
      client.join(room);
    }
  }

  @SubscribeMessage('leave:availability')
  handleLeaveAvailability(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { barberId: string; date: string },
  ) {
    if (payload?.barberId && payload?.date) {
      const room = `availability:${payload.barberId}:${payload.date}`;
      client.leave(room);
    }
  }

  emitSlotsUpdated(barberId: string, date: string, reason: string) {
    const room = `availability:${barberId}:${date}`;
    const eventPayload = { barberId, date, reason, timestamp: Date.now() };
    this.server.to(room).emit('slots:updated', eventPayload);
    this.server.emit('appointments:changed', eventPayload);
  }

  emitRateUpdated(bcvRate: number, bcvRateUpdatedAt: Date) {
    this.server.emit('rate:updated', { bcvRate, bcvRateUpdatedAt });
  }
}
