import '../load-env.js';
import { createDataSource } from './data-source.js';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const dataSource = await createDataSource(url).initialize();
try {
  const applied = await dataSource.runMigrations({ transaction: 'each' });
  console.log(
    applied.length > 0
      ? `Applied: ${applied.map((migration) => migration.name).join(', ')}`
      : 'Database is up to date',
  );
} finally {
  await dataSource.destroy();
}
