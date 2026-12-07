import { DataSource, type DataSourceOptions } from 'typeorm';
import { ENTITIES } from './entities.js';
import { Init1761500000000 } from './migrations/1761500000000-init.js';
import { SnakeNamingStrategy } from './naming-strategy.js';

export function dataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: ENTITIES,
    migrations: [Init1761500000000],
    namingStrategy: new SnakeNamingStrategy(),
    // The schema is owned by the hand-written migrations, never by the entities.
    synchronize: false,
  };
}

export function createDataSource(url: string): DataSource {
  return new DataSource(dataSourceOptions(url));
}
