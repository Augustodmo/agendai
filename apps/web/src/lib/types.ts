export type Role = 'owner' | 'admin' | 'staff';

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'canceled' | 'no_show';

export interface Session {
  accessToken: string;
  expiresIn: number;
  user: { id: string; name: string; email: string; role: Role };
  organization: { id: string; name: string; slug: string };
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  phone: string | null;
  address: string | null;
  slotIntervalMinutes: number;
  minNoticeMinutes: number;
  bookingWindowDays: number;
  cancellationNoticeHours: number;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  color: string;
  active: boolean;
}

export interface WorkingHours {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

export interface Professional {
  id: string;
  name: string;
  bio: string | null;
  color: string;
  active: boolean;
  serviceIds: string[];
  workingHours: WorkingHours[];
}

export interface Appointment {
  id: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  priceCents: number;
  notes: string | null;
  source: 'online' | 'dashboard';
  professional: { id: string; name: string; color: string };
  service: { id: string; name: string; color: string; durationMinutes: number };
  customer: { id: string; name: string; phone: string; email: string | null };
}

export interface DashboardSummary {
  date: string;
  timezone: string;
  today: { appointments: number; revenueCents: number };
  week: { start: string; appointments: number; revenueCents: number; occupancy: number };
  noShowRate: number;
}

export interface PublicProfile {
  organization: {
    name: string;
    slug: string;
    phone: string | null;
    address: string | null;
    timezone: string;
    bookingWindowDays: number;
    today: string;
  };
  services: Pick<
    Service,
    'id' | 'name' | 'description' | 'durationMinutes' | 'priceCents' | 'color'
  >[];
  professionals: Pick<Professional, 'id' | 'name' | 'bio' | 'color' | 'serviceIds'>[];
}

export interface Slot {
  startsAt: string;
  endsAt: string;
  professionalIds: string[];
}

export interface PublicBooking {
  token: string;
  status: AppointmentStatus;
  startsAt: string;
  endsAt: string;
  priceCents: number;
  service: { name: string; durationMinutes: number };
  professional: { name: string };
  customer: { name: string };
  organization: {
    name: string;
    slug: string;
    address: string | null;
    phone: string | null;
    timezone: string;
  };
  cancelDeadline: string;
  canCancel: boolean;
}

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: 'Agendado',
  confirmed: 'Confirmado',
  completed: 'Atendido',
  canceled: 'Cancelado',
  no_show: 'Faltou',
};
