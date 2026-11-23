import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { EnvModule } from './config/env/env.module';
import { PersistencyModule } from './persistency/persistency.module';
import { RoutersModule } from './routers/routers.module';

// The layer modules and nothing else: a new feature does not change this file.
@Module({
  imports: [EnvModule, CqrsModule.forRoot(), PersistencyModule, RoutersModule],
})
export class AppModule {}
