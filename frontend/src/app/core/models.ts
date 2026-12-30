export type Role = 'ADMIN' | 'BARBER' | 'CLIENT';
export type AppointmentStatus = 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type PaymentStatus = 'UNPAID' | 'PENDING_VERIFICATION' | 'PAID' | 'REJECTED';
export type MembershipStatus = 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
export type SlotStatus =
  | 'AVAILABLE'
  | 'BOOKED'
  | 'LOCKED_BY_OTHER'
  | 'LOCKED_BY_ME'
  | 'BLOCKED'
  | 'PAST';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  barberId?: string | null;
}

export interface ShopSettings {
  id: number;
  shopName: string;
  tagline: string;
  address: string;
  whatsappNumber: string;
  currencySymbol: string;
  showBsCurrency: boolean;
  bcvRate: number;
  bcvRateUpdatedAt: string;
  bcvAutoSync: boolean;
  bcvLastError?: string | null;
  timeFormat: string;
  lockDurationMinutes: number;
  cancelMinHours: number;
}

export interface BarberGalleryImage {
  id: string;
  imageUrl: string;
  caption?: string | null;
}

export interface BarberSchedule {
  id?: string;
  dayOfWeek: number;
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart?: string | null;
  breakEnd?: string | null;
  capacity?: {
    workingMinutes: number;
    maxAppointments: number;
  };
}

export interface BarberTimeOff {
  id: string;
  barberId: string;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string | null;
}

export interface Barber {
  id: string;
  userId: string;
  displayName: string;
  nickname?: string | null;
  bio: string;
  specialty: string;
  yearsExperience: number;
  avatarUrl: string;
  instagram?: string | null;
  whatsapp?: string | null;
  paymentQrUrl?: string | null;
  paymentInstructions?: string | null;
  averageServiceMinutes: number;
  bufferMinutes: number;
  useFixedDuration: boolean;
  isActive: boolean;
  galleryImages: BarberGalleryImage[];
  schedules: BarberSchedule[];
  timeOffs?: BarberTimeOff[];
  weeklyMaxAppointments?: number;
  user?: {
    id: string;
    email: string;
    role: Role;
    phone?: string | null;
  };
}

export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  priceUsd: number;
  priceBs: number;
  bcvRate?: number;
  isActive: boolean;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  label: string;
  status: SlotStatus;
  lockExpiresAt?: string;
  lockId?: string;
}

export interface AvailabilityResponse {
  barberId: string;
  date: string;
  isWorking: boolean;
  schedule?: {
    startTime: string;
    endTime: string;
    breakStart?: string | null;
    breakEnd?: string | null;
  };
  durationMinutes: number;
  bufferMinutes: number;
  totalSlots: number;
  availableSlots: number;
  slots: TimeSlot[];
}

export interface SlotLock {
  id: string;
  barberId: string;
  date: string;
  startTime: string;
  endTime: string;
  sessionId: string;
  expiresAt: string;
}

export interface Appointment {
  id: string;
  code: string;
  barberId: string;
  serviceId: string;
  clientId?: string | null;
  clientName: string;
  clientPhone: string;
  clientEmail?: string | null;
  date: string;
  startTime: string;
  endTime: string;
  startTimeLabel?: string;
  endTimeLabel?: string;
  durationMinutes: number;
  priceUsd: number;
  bcvRateAtBooking: number;
  priceBs: number;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  paymentAmount?: number | null;
  paymentCurrency?: string | null;
  paymentProofUrl?: string | null;
  paidAt?: string | null;
  isCourtesy?: boolean;
  courtesyNote?: string | null;
  courtesyDiscount?: number;
  isWalkIn: boolean;
  notes?: string | null;
  whatsappUrl?: string | null;
  barber?: {
    id: string;
    displayName: string;
    nickname?: string | null;
    avatarUrl: string;
    whatsapp?: string | null;
    paymentQrUrl?: string | null;
    paymentInstructions?: string | null;
  };
  service?: ServiceItem;
}

export interface AnalyticsSummary {
  bcvRate: number;
  bcvRateUpdatedAt: string;
  today: {
    total: number;
    completed: number;
    cancelled: number;
    revenueUsd: number;
    revenueBs: number;
  };
  week: {
    total: number;
    revenueUsd: number;
    revenueBs: number;
  };
  month: {
    total: number;
    revenueUsd: number;
    revenueBs: number;
  };
  byBarber: Array<{
    barberId: string;
    displayName: string;
    nickname?: string | null;
    avatarUrl: string;
    todayCount: number;
    weekCount: number;
    completedCount: number;
    cancelledCount: number;
    todayRevenueUsd: number;
    todayRevenueBs: number;
    weekRevenueUsd: number;
    weekRevenueBs: number;
    monthRevenueUsd: number;
    monthRevenueBs: number;
  }>;
}

export interface MembershipPlan {
  id: string;
  name: string;
  description: string;
  priceUsd: number;
  priceBs: number;
  bcvRate?: number;
  durationDays: number;
  cutsIncluded: number | null;
  benefits: string;
  isFeatured: boolean;
  isActive: boolean;
}

export interface ClientMembership {
  id: string;
  planId: string;
  plan?: MembershipPlan;
  clientId?: string | null;
  clientName: string;
  clientPhone: string;
  clientEmail?: string | null;
  status: MembershipStatus;
  cutsUsed: number;
  cutsTotal: number | null;
  priceUsd: number;
  bcvRateAtSignup: number;
  priceBs: number;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  paymentProofUrl?: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  notes?: string | null;
  whatsappUrl?: string | null;
  createdAt: string;
}

export interface PaymentMethodConfig {
  id: string;
  name: string;
  details: string;
  qrUrl?: string | null;
  currency: 'BS' | 'USD' | 'BOTH' | string;
  requiresReference: boolean;
  isActive: boolean;
}
