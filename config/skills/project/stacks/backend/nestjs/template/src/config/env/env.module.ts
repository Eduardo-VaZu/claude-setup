import { Global, Module } from '@nestjs/common';
import { ENV } from './env.token';
import { validateEnv } from './validate-env';

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: () => validateEnv(process.env) }],
  exports: [ENV],
})
export class EnvModule {}
