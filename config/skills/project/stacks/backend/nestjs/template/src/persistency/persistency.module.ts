import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { buildDataSourceOptions } from '../config/database/data-source.options';
import type { Env } from '../config/env/env.schema';
import { ENV } from '../config/env/env.token';
import { DatabaseCheck } from './checks/database/database.check';
import { DatabaseCheckAdapter } from './checks/database/database.check.adapter';

// The only file that knows a port and its adapter. Global, so feature modules import nothing
// for persistence.
@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => buildDataSourceOptions(env),
    }),
  ],
  providers: [{ provide: DatabaseCheck, useClass: DatabaseCheckAdapter }],
  exports: [DatabaseCheck],
})
export class PersistencyModule {}
