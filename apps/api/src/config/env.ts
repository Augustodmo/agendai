import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  DATABASE_URL: z.string().min(1),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must have at least 32 characters'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  /** Send the refresh cookie only over HTTPS. Turn on behind TLS in production. */
  COOKIE_SECURE: z.stringbool().default(false),

  /** Public URL of the web app, used in e-mail links. */
  WEB_URL: z.string().default('http://localhost:3000'),
  /** smtp://user:pass@host:port. Without it e-mails are only logged. */
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default('Agendaí <nao-responda@agendai.dev>'),
  REMINDERS_ENABLED: z.stringbool().default(true),
});

export type Env = z.infer<typeof schema>;

export const ENV = Symbol('ENV');

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment variables:\n${issues.join('\n')}`);
  }
  return parsed.data;
}
