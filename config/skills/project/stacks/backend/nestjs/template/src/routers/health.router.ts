import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseCheck } from '../persistency/checks/database/database.check';
import { type HealthResponse, HealthResponseSchema } from './health.contract';

// The one documented route that skips the bus: no rule, no transaction, polled often.
@Controller('health')
export class HealthRouter {
  constructor(private readonly database: DatabaseCheck) {}

  @Get()
  async check(): Promise<HealthResponse> {
    if (!(await this.database.isUp())) {
      throw new ServiceUnavailableException(HealthResponseSchema.parse({ status: 'unavailable' }));
    }
    return HealthResponseSchema.parse({ status: 'ok' });
  }
}
