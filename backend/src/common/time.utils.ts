export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function rangesOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}

export function calculateDailyCapacity(params: {
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart?: string | null;
  breakEnd?: string | null;
  slotDurationMinutes: number;
  bufferMinutes: number;
}): { workingMinutes: number; maxAppointments: number } {
  if (!params.isWorking) {
    return { workingMinutes: 0, maxAppointments: 0 };
  }

  const start = timeToMinutes(params.startTime);
  const end = timeToMinutes(params.endTime);
  if (end <= start) {
    return { workingMinutes: 0, maxAppointments: 0 };
  }

  const step = Math.max(5, params.slotDurationMinutes + params.bufferMinutes);
  let breakStart = -1;
  let breakEnd = -1;

  if (params.breakStart && params.breakEnd) {
    breakStart = timeToMinutes(params.breakStart);
    breakEnd = timeToMinutes(params.breakEnd);
  }

  let workingMinutes = end - start;
  if (breakStart >= start && breakEnd <= end && breakEnd > breakStart) {
    workingMinutes -= breakEnd - breakStart;
  }

  let count = 0;
  let cursor = start;
  while (cursor + params.slotDurationMinutes <= end) {
    const slotEnd = cursor + params.slotDurationMinutes;
    if (
      breakStart !== -1 &&
      breakEnd !== -1 &&
      rangesOverlap(cursor, slotEnd, breakStart, breakEnd)
    ) {
      cursor = breakEnd;
      continue;
    }
    count++;
    cursor += step;
  }

  return { workingMinutes, maxAppointments: count };
}

export function getDayOfWeekFromDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function normalizePhone(phone?: string | null): string {
  if (!phone) return '';
  return phone.replace(/\D/g, '');
}

export function generateAppointmentCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'BS-';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}
