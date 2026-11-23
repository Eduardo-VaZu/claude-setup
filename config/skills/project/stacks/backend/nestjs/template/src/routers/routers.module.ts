import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { HealthRouter } from './health.router';
import { DomainErrorFilter } from './http/domain-error.filter';

// Globals go through APP_* here, never in main.ts, which the tests never run.
@Module({
  controllers: [HealthRouter],
  providers: [{ provide: APP_FILTER, useClass: DomainErrorFilter }],
})
export class RoutersModule {}
