import pg from 'pg';
import { createDataSource } from '../src/database/data-source.js';
import { TEST_ENV } from './env.js';

/** Fresh, fully migrated database for every run. */
export default async function setup() {
  const client = new pg.Client({ connectionString: TEST_ENV.DATABASE_URL });
  await client.connect();
  await client.query('drop schema if exists public cascade; create schema public;');
  await client.end();

  const dataSource = await createDataSource(TEST_ENV.DATABASE_URL).initialize();
  await dataSource.runMigrations();
  await dataSource.destroy();
}
