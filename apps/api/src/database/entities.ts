import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';

/*
 * All entities live in one file on purpose: with native ESM, entities that
 * reference each other across files hit circular-import problems. Columns are
 * camelCase here and snake_case in Postgres (see naming-strategy.ts).
 */

export type Role = 'owner' | 'admin' | 'staff';

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'canceled' | 'no_show';

export type AppointmentSource = 'online' | 'dashboard';

/** Statuses that occupy the professional's time. Mirrors the exclusion constraint. */
export const ACTIVE_STATUSES: AppointmentStatus[] = ['scheduled', 'confirmed'];

@Entity('organizations')
export class Organization {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ unique: true }) slug: string;
  @Column({ default: 'America/Sao_Paulo' }) timezone: string;
  @Column({ type: 'text', nullable: true }) phone: string | null;
  @Column({ type: 'text', nullable: true }) address: string | null;
  /** Granularity of the times offered to customers. */
  @Column({ type: 'smallint', default: 15 }) slotIntervalMinutes: number;
  /** Customers cannot book closer than this to the start time. */
  @Column({ type: 'int', default: 120 }) minNoticeMinutes: number;
  @Column({ type: 'smallint', default: 30 }) bookingWindowDays: number;
  /** Customers can cancel online until this many hours before the appointment. */
  @Column({ type: 'smallint', default: 2 }) cancellationNoticeHours: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') organizationId: string;
  @ManyToOne(() => Organization, { onDelete: 'CASCADE' })
  @JoinColumn()
  organization: Relation<Organization>;
  @Column() name: string;
  @Column({ unique: true }) email: string;
  @Column({ select: false }) passwordHash: string;
  @Column({ type: 'text' }) role: Role;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') userId: string;
  /** Every token issued from the same login shares a family. */
  @Index() @Column('uuid') familyId: string;
  /** SHA-256 of the token. The token itself only exists in the browser cookie. */
  @Column({ unique: true }) tokenHash: string;
  @Column({ type: 'timestamptz' }) expiresAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) revokedAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('services')
export class Service {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') organizationId: string;
  @Column() name: string;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ type: 'smallint' }) durationMinutes: number;
  @Column({ type: 'int' }) priceCents: number;
  @Column({ default: '#9DB4FF' }) color: string;
  @Column({ default: true }) active: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('professionals')
export class Professional {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') organizationId: string;
  @Column() name: string;
  @Column({ type: 'text', nullable: true }) bio: string | null;
  @Column({ default: '#7BE0B0' }) color: string;
  @Column({ default: true }) active: boolean;

  @ManyToMany(() => Service)
  @JoinTable({
    name: 'professional_services',
    joinColumn: { name: 'professional_id' },
    inverseJoinColumn: { name: 'service_id' },
  })
  services: Relation<Service[]>;

  @OneToMany(
    () => WorkingHours,
    (hours) => hours.professional,
    { cascade: true },
  )
  workingHours: Relation<WorkingHours[]>;

  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('working_hours')
export class WorkingHours {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') professionalId: string;
  @ManyToOne(
    () => Professional,
    (professional) => professional.workingHours,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn()
  professional: Relation<Professional>;
  /** 0 = Sunday ... 6 = Saturday */
  @Column({ type: 'smallint' }) weekday: number;
  /** Minutes since midnight, in the organization's timezone. */
  @Column({ type: 'smallint' }) startMinute: number;
  @Column({ type: 'smallint' }) endMinute: number;
}

@Entity('time_off')
export class TimeOff {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') professionalId: string;
  @Column({ type: 'timestamptz' }) startsAt: Date;
  @Column({ type: 'timestamptz' }) endsAt: Date;
  @Column({ type: 'text', nullable: true }) reason: string | null;
}

@Entity('customers')
@Index(['organizationId', 'phone'], { unique: true })
export class Customer {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') organizationId: string;
  @Column() name: string;
  /** E.164 */
  @Column() phone: string;
  @Column({ type: 'text', nullable: true }) email: string | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('appointments')
export class Appointment {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') organizationId: string;
  @Column('uuid') professionalId: string;
  @ManyToOne(() => Professional)
  @JoinColumn()
  professional: Relation<Professional>;
  @Column('uuid') serviceId: string;
  @ManyToOne(() => Service)
  @JoinColumn()
  service: Relation<Service>;
  @Column('uuid') customerId: string;
  @ManyToOne(() => Customer)
  @JoinColumn()
  customer: Relation<Customer>;
  @Column({ type: 'timestamptz' }) startsAt: Date;
  @Column({ type: 'timestamptz' }) endsAt: Date;
  @Column({ type: 'text', default: 'scheduled' }) status: AppointmentStatus;
  /** Price at booking time, so later price changes do not rewrite history. */
  @Column({ type: 'int' }) priceCents: number;
  @Column({ type: 'text', nullable: true }) notes: string | null;
  @Column({ type: 'text' }) source: AppointmentSource;
  /** Secret used in the customer's "manage my booking" link. */
  @Column({ unique: true, select: false }) publicToken: string;
  @Column({ type: 'timestamptz', nullable: true }) reminderSentAt: Date | null;
  @Column({ type: 'timestamptz', nullable: true }) canceledAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

export const ENTITIES = [
  Organization,
  User,
  RefreshToken,
  Service,
  Professional,
  WorkingHours,
  TimeOff,
  Customer,
  Appointment,
];
