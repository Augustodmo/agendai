import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1761500000000 implements MigrationInterface {
  name = 'Init1761500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- Lets a GiST index combine "=" on uuid with "&&" on time ranges (see appointments_no_overlap).
      create extension if not exists btree_gist;

      create table organizations (
        id uuid primary key default gen_random_uuid(),
        name text not null,
        slug text not null unique,
        timezone text not null default 'America/Sao_Paulo',
        phone text,
        address text,
        slot_interval_minutes smallint not null default 15
          check (slot_interval_minutes in (5, 10, 15, 20, 30, 60)),
        min_notice_minutes int not null default 120 check (min_notice_minutes >= 0),
        booking_window_days smallint not null default 30 check (booking_window_days between 1 and 365),
        cancellation_notice_hours smallint not null default 2 check (cancellation_notice_hours >= 0),
        created_at timestamptz not null default now()
      );

      create table users (
        id uuid primary key default gen_random_uuid(),
        organization_id uuid not null references organizations (id) on delete cascade,
        name text not null,
        email text not null unique,
        password_hash text not null,
        role text not null check (role in ('owner', 'admin', 'staff')),
        created_at timestamptz not null default now()
      );
      create index users_organization_id_idx on users (organization_id);

      create table refresh_tokens (
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null references users (id) on delete cascade,
        family_id uuid not null,
        token_hash text not null unique,
        expires_at timestamptz not null,
        revoked_at timestamptz,
        created_at timestamptz not null default now()
      );
      create index refresh_tokens_user_id_idx on refresh_tokens (user_id);
      create index refresh_tokens_family_id_idx on refresh_tokens (family_id);

      create table services (
        id uuid primary key default gen_random_uuid(),
        organization_id uuid not null references organizations (id) on delete cascade,
        name text not null,
        description text,
        duration_minutes smallint not null check (duration_minutes between 5 and 600),
        price_cents int not null check (price_cents >= 0),
        color text not null default '#9DB4FF',
        active boolean not null default true,
        created_at timestamptz not null default now()
      );
      create index services_organization_id_idx on services (organization_id);

      create table professionals (
        id uuid primary key default gen_random_uuid(),
        organization_id uuid not null references organizations (id) on delete cascade,
        name text not null,
        bio text,
        color text not null default '#7BE0B0',
        active boolean not null default true,
        created_at timestamptz not null default now()
      );
      create index professionals_organization_id_idx on professionals (organization_id);

      create table professional_services (
        professional_id uuid not null references professionals (id) on delete cascade,
        service_id uuid not null references services (id) on delete cascade,
        primary key (professional_id, service_id)
      );
      create index professional_services_service_id_idx on professional_services (service_id);

      create table working_hours (
        id uuid primary key default gen_random_uuid(),
        professional_id uuid not null references professionals (id) on delete cascade,
        weekday smallint not null check (weekday between 0 and 6),
        start_minute smallint not null check (start_minute between 0 and 1439),
        end_minute smallint not null check (end_minute between 1 and 1440),
        check (start_minute < end_minute)
      );
      create index working_hours_professional_id_idx on working_hours (professional_id);

      create table time_off (
        id uuid primary key default gen_random_uuid(),
        professional_id uuid not null references professionals (id) on delete cascade,
        starts_at timestamptz not null,
        ends_at timestamptz not null,
        reason text,
        check (starts_at < ends_at)
      );
      create index time_off_professional_id_idx on time_off (professional_id, starts_at);

      create table customers (
        id uuid primary key default gen_random_uuid(),
        organization_id uuid not null references organizations (id) on delete cascade,
        name text not null,
        phone text not null,
        email text,
        created_at timestamptz not null default now(),
        unique (organization_id, phone)
      );

      create table appointments (
        id uuid primary key default gen_random_uuid(),
        organization_id uuid not null references organizations (id) on delete cascade,
        professional_id uuid not null references professionals (id),
        service_id uuid not null references services (id),
        customer_id uuid not null references customers (id),
        starts_at timestamptz not null,
        ends_at timestamptz not null,
        status text not null default 'scheduled'
          check (status in ('scheduled', 'confirmed', 'completed', 'canceled', 'no_show')),
        price_cents int not null check (price_cents >= 0),
        notes text,
        source text not null check (source in ('online', 'dashboard')),
        public_token text not null unique,
        reminder_sent_at timestamptz,
        canceled_at timestamptz,
        created_at timestamptz not null default now(),
        check (starts_at < ends_at),

        -- The real guarantee against double booking: two active appointments of
        -- the same professional can never overlap, no matter how many requests
        -- arrive at the same time. '[)' lets one end exactly when the next starts.
        constraint appointments_no_overlap exclude using gist (
          professional_id with =,
          tstzrange(starts_at, ends_at, '[)') with &&
        ) where (status in ('scheduled', 'confirmed'))
      );
      create index appointments_organization_starts_idx on appointments (organization_id, starts_at);
      create index appointments_professional_starts_idx on appointments (professional_id, starts_at);
      create index appointments_pending_reminder_idx on appointments (starts_at)
        where reminder_sent_at is null and status in ('scheduled', 'confirmed');
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      drop table if exists appointments, customers, time_off, working_hours,
        professional_services, professionals, services, refresh_tokens, users, organizations;
    `);
  }
}
