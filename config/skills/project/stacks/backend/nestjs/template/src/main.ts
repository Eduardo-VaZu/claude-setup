// Bootstrap only: nothing a test needs may live here, because main.ts does not run in the tests.
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { validateEnv } from './config/env/validate-env';
import { logLevelsFrom } from './config/logging/log-levels';

async function bootstrap(): Promise<void> {
  const env = validateEnv(process.env);
  const app = await NestFactory.create(AppModule);
  app.useLogger(logLevelsFrom(env.LOG_LEVEL));
  app.enableShutdownHooks();
  await app.listen(env.PORT, '0.0.0.0');
}

void bootstrap();
