import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';
import {
  AnalyticsSummary,
  Appointment,
  AppointmentStatus,
  AvailabilityResponse,
  Barber,
  BarberSchedule,
  BarberTimeOff,
  ClientMembership,
  MembershipPlan,
  MembershipStatus,
  PaymentMethodConfig,
  PaymentStatus,
  ServiceItem,
  ShopSettings,
  SlotLock,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly base = environment.apiUrl;

  constructor(private http: HttpClient) {}

  // Settings & BCV
  getSettings() {
    return this.http.get<ShopSettings>(`${this.base}/settings`);
  }

  updateSettings(payload: Partial<ShopSettings>) {
    return this.http.patch<ShopSettings>(`${this.base}/settings`, payload);
  }

  syncBcvRate() {
    return this.http.post<{
      success: boolean;
      bcvRate: number;
      bcvRateUpdatedAt: string;
      bcvLastError?: string | null;
    }>(`${this.base}/exchange-rate/sync`, {});
  }

  // Barbers
  getBarbers(all = false) {
    return this.http.get<Barber[]>(`${this.base}/barbers${all ? '/all' : ''}`);
  }

  getBarber(id: string) {
    return this.http.get<Barber>(`${this.base}/barbers/${id}`);
  }

  createBarber(payload: any) {
    return this.http.post<Barber>(`${this.base}/barbers`, payload);
  }

  updateBarber(id: string, payload: Partial<Barber>) {
    return this.http.patch<Barber>(`${this.base}/barbers/${id}`, payload);
  }

  updateBarberSchedules(id: string, schedules: BarberSchedule[]) {
    return this.http.put<Barber>(`${this.base}/barbers/${id}/schedules`, {
      schedules,
    });
  }

  addGalleryImage(barberId: string, imageUrl: string, caption?: string) {
    return this.http.post(`${this.base}/barbers/${barberId}/gallery`, {
      imageUrl,
      caption,
    });
  }

  removeGalleryImage(barberId: string, imageId: string) {
    return this.http.delete(`${this.base}/barbers/${barberId}/gallery/${imageId}`);
  }

  getTimeOffs(barberId: string, date?: string) {
    let params = new HttpParams();
    if (date) params = params.set('date', date);
    return this.http.get<BarberTimeOff[]>(
      `${this.base}/barbers/${barberId}/time-offs`,
      { params },
    );
  }

  createTimeOff(
    barberId: string,
    payload: { date: string; startTime: string; endTime: string; reason?: string },
  ) {
    return this.http.post<BarberTimeOff>(
      `${this.base}/barbers/${barberId}/time-offs`,
      payload,
    );
  }

  deleteTimeOff(barberId: string, timeOffId: string) {
    return this.http.delete(
      `${this.base}/barbers/${barberId}/time-offs/${timeOffId}`,
    );
  }

  // Services
  getServices(all = false) {
    return this.http.get<ServiceItem[]>(`${this.base}/services${all ? '/all' : ''}`);
  }

  createService(payload: Partial<ServiceItem>) {
    return this.http.post<ServiceItem>(`${this.base}/services`, payload);
  }

  updateService(id: string, payload: Partial<ServiceItem>) {
    return this.http.patch<ServiceItem>(`${this.base}/services/${id}`, payload);
  }

  deleteService(id: string) {
    return this.http.delete(`${this.base}/services/${id}`);
  }

  // Availability & Locks
  getAvailability(
    barberId: string,
    date: string,
    serviceId?: string,
    sessionId?: string,
  ) {
    let params = new HttpParams().set('barberId', barberId).set('date', date);
    if (serviceId) params = params.set('serviceId', serviceId);
    if (sessionId) params = params.set('sessionId', sessionId);
    return this.http.get<AvailabilityResponse>(`${this.base}/availability`, {
      params,
    });
  }

  createLock(payload: {
    barberId: string;
    date: string;
    startTime: string;
    serviceId?: string;
    sessionId: string;
  }) {
    return this.http.post<SlotLock>(`${this.base}/locks`, payload);
  }

  releaseSessionLocks(sessionId: string) {
    return this.http.delete(`${this.base}/locks/session/${sessionId}`);
  }

  // Appointments
  createAppointment(payload: {
    barberId: string;
    serviceId: string;
    date: string;
    startTime: string;
    clientName: string;
    clientPhone: string;
    clientEmail?: string;
    notes?: string;
    sessionId?: string;
    hasAdvancePayment?: boolean;
    paymentMethod?: string;
    paymentReference?: string;
    paymentAmount?: number;
    paymentCurrency?: string;
    paymentProofUrl?: string;
  }) {
    return this.http.post<Appointment>(`${this.base}/appointments`, payload);
  }

  createWalkIn(payload: {
    barberId: string;
    serviceId: string;
    date: string;
    startTime: string;
    clientName: string;
    clientPhone?: string;
    notes?: string;
  }) {
    return this.http.post<Appointment>(
      `${this.base}/appointments/walk-in`,
      payload,
    );
  }

  getMyAppointments() {
    return this.http.get<Appointment[]>(`${this.base}/appointments/my`);
  }

  getAppointmentByCode(code: string) {
    return this.http.get<Appointment>(`${this.base}/appointments/code/${code}`);
  }

  reportPaymentByCode(
    code: string,
    payload: {
      paymentMethod?: string;
      paymentReference: string;
      paymentAmount?: number;
      paymentCurrency?: string;
      paymentProofUrl?: string;
    },
  ) {
    return this.http.patch<Appointment>(
      `${this.base}/appointments/code/${code}/payment`,
      payload,
    );
  }

  getAdminAppointments(filters?: {
    barberId?: string;
    date?: string;
    status?: AppointmentStatus;
  }) {
    let params = new HttpParams();
    if (filters?.barberId) params = params.set('barberId', filters.barberId);
    if (filters?.date) params = params.set('date', filters.date);
    if (filters?.status) params = params.set('status', filters.status);
    return this.http.get<Appointment[]>(`${this.base}/appointments`, { params });
  }

  updateAppointmentStatus(id: string, status: AppointmentStatus) {
    return this.http.patch<Appointment>(`${this.base}/appointments/${id}/status`, {
      status,
    });
  }

  updateAppointmentPayment(
    id: string,
    payload: {
      paymentStatus: PaymentStatus;
      paymentMethod?: string;
      paymentReference?: string;
      paymentAmount?: number;
      paymentCurrency?: string;
      paymentProofUrl?: string;
    },
  ) {
    return this.http.patch<Appointment>(
      `${this.base}/appointments/${id}/payment`,
      payload,
    );
  }

  updateAppointmentCourtesy(
    id: string,
    payload: {
      isCourtesy: boolean;
      courtesyNote?: string;
      courtesyDiscount?: number;
    },
  ) {
    return this.http.patch<Appointment>(
      `${this.base}/appointments/${id}/courtesy`,
      payload,
    );
  }

  cancelMyAppointment(id: string) {
    return this.http.patch<Appointment>(`${this.base}/appointments/${id}/cancel`, {});
  }

  // Uploads
  uploadImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string; path: string; filename: string }>(
      `${this.base}/uploads/image`,
      formData,
    );
  }

  uploadPaymentProof(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string; path: string; filename: string }>(
      `${this.base}/uploads/payment-proof`,
      formData,
    );
  }

  // Analytics
  getAnalyticsSummary() {
    return this.http.get<AnalyticsSummary>(`${this.base}/analytics/summary`);
  }

  // Memberships
  getMembershipPlans(all = false) {
    return this.http.get<MembershipPlan[]>(
      `${this.base}/memberships/plans${all ? '/all' : ''}`,
    );
  }

  createMembershipPlan(payload: Partial<MembershipPlan>) {
    return this.http.post<MembershipPlan>(
      `${this.base}/memberships/plans`,
      payload,
    );
  }

  updateMembershipPlan(id: string, payload: Partial<MembershipPlan>) {
    return this.http.patch<MembershipPlan>(
      `${this.base}/memberships/plans/${id}`,
      payload,
    );
  }

  deleteMembershipPlan(id: string) {
    return this.http.delete(`${this.base}/memberships/plans/${id}`);
  }

  subscribeMembership(payload: {
    planId: string;
    clientName: string;
    clientPhone: string;
    clientEmail?: string;
    paymentMethod?: string;
    paymentReference?: string;
    paymentProofUrl?: string;
    notes?: string;
  }) {
    return this.http.post<ClientMembership>(
      `${this.base}/memberships/subscribe`,
      payload,
    );
  }

  getMyMemberships() {
    return this.http.get<ClientMembership[]>(`${this.base}/memberships/my`);
  }

  getAllSubscriptions() {
    return this.http.get<ClientMembership[]>(
      `${this.base}/memberships/subscriptions`,
    );
  }

  updateSubscription(
    id: string,
    payload: { status?: MembershipStatus; cutsUsed?: number; notes?: string },
  ) {
    return this.http.patch<ClientMembership>(
      `${this.base}/memberships/subscriptions/${id}`,
      payload,
    );
  }

  getPaymentMethods(all = false) {
    return this.http.get<PaymentMethodConfig[]>(
      `${this.base}/memberships/payment-methods${all ? '/all' : ''}`,
    );
  }

  createPaymentMethod(payload: Partial<PaymentMethodConfig>) {
    return this.http.post<PaymentMethodConfig>(
      `${this.base}/memberships/payment-methods`,
      payload,
    );
  }

  updatePaymentMethod(id: string, payload: Partial<PaymentMethodConfig>) {
    return this.http.patch<PaymentMethodConfig>(
      `${this.base}/memberships/payment-methods/${id}`,
      payload,
    );
  }

  deletePaymentMethod(id: string) {
    return this.http.delete(`${this.base}/memberships/payment-methods/${id}`);
  }
}
