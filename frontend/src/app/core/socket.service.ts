import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SocketService {
  private socket: Socket;
  private slotsUpdated$ = new Subject<{ barberId: string; date: string; reason: string }>();
  private rateUpdated$ = new Subject<{ bcvRate: number; bcvRateUpdatedAt: string }>();
  private appointmentsChanged$ = new Subject<{ barberId: string; date: string; reason: string }>();

  constructor() {
    this.socket = io(environment.wsUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    this.socket.on('slots:updated', (data) => this.slotsUpdated$.next(data));
    this.socket.on('rate:updated', (data) => this.rateUpdated$.next(data));
    this.socket.on('appointments:changed', (data) =>
      this.appointmentsChanged$.next(data),
    );
  }

  joinAvailability(barberId: string, date: string) {
    this.socket.emit('join:availability', { barberId, date });
  }

  leaveAvailability(barberId: string, date: string) {
    this.socket.emit('leave:availability', { barberId, date });
  }

  onSlotsUpdated(): Observable<{ barberId: string; date: string; reason: string }> {
    return this.slotsUpdated$.asObservable();
  }

  onRateUpdated(): Observable<{ bcvRate: number; bcvRateUpdatedAt: string }> {
    return this.rateUpdated$.asObservable();
  }

  onAppointmentsChanged(): Observable<{ barberId: string; date: string; reason: string }> {
    return this.appointmentsChanged$.asObservable();
  }
}
