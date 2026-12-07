'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type {
  Appointment,
  AppointmentStatus,
  DashboardSummary,
  Member,
  Organization,
  Professional,
  Service,
} from './types';

export const keys = {
  organization: ['organization'] as const,
  members: ['members'] as const,
  services: ['services'] as const,
  professionals: ['professionals'] as const,
  appointments: (from: string, to: string) => ['appointments', from, to] as const,
  dashboard: ['dashboard'] as const,
};

export const useOrganization = () =>
  useQuery({ queryKey: keys.organization, queryFn: () => api<Organization>('/organization') });

export const useMembers = (enabled = true) =>
  useQuery({
    queryKey: keys.members,
    queryFn: () => api<Member[]>('/organization/members'),
    enabled,
  });

export const useServices = () =>
  useQuery({ queryKey: keys.services, queryFn: () => api<Service[]>('/services') });

export const useProfessionals = () =>
  useQuery({ queryKey: keys.professionals, queryFn: () => api<Professional[]>('/professionals') });

export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api<DashboardSummary>('/dashboard') });

export const useAppointments = (from: string, to: string) =>
  useQuery({
    queryKey: keys.appointments(from, to),
    queryFn: () =>
      api<Appointment[]>(
        `/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      ),
  });

/** Changing an appointment touches the agenda and the dashboard numbers. */
export function useUpdateStatus() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStatus }) =>
      api<Appointment>(`/appointments/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['appointments'] });
      client.invalidateQueries({ queryKey: keys.dashboard });
    },
  });
}
