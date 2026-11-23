import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import type { Env } from '../env/env.schema';

// Shared by the app and the TypeORM CLI. Entities and migrations are found by glob, so this
// file imports nothing from persistency.
export function buildDataSourceOptions(env: Pick<Env, 'DATABASE_URL'>): DataSourceOptions {
  return {
    type: 'postgres',
    url: env.DATABASE_URL,
    entities: [join(__dirname, '..', '..', 'persistency', 'models', '*.entity.{ts,js}')],
    migrations: [join(__dirname, '..', '..', 'migrations', '*.{ts,js}')],
    // The schema changes only through migrations.
    synchronize: false,
    migrationsRun: false,
  };
}
