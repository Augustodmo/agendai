import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { PublicProfile } from '@/lib/types';
import { BookingFlow } from './booking-flow';

const API_URL = process.env.API_URL ?? 'http://localhost:3001';

async function load(slug: string): Promise<PublicProfile | null> {
  const res = await fetch(`${API_URL}/api/public/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Could not load ${slug}: ${res.status}`);
  return res.json();
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await load((await params).slug);
  return profile
    ? {
        title: `Agendar em ${profile.organization.name}`,
        description: `Escolha o serviço, o profissional e o horário. ${profile.organization.address ?? ''}`,
      }
    : {};
}

export default async function PublicBookingPage({ params }: Props) {
  const profile = await load((await params).slug);
  if (!profile) notFound();
  return <BookingFlow profile={profile} />;
}
