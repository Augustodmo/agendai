export const TEST_ENV = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/agendai_test',
  JWT_SECRET: 'test-secret-test-secret-test-secret',
  REMINDERS_ENABLED: 'false',
};
