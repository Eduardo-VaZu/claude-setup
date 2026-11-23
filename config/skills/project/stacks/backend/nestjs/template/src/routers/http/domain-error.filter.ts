import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { DomainError } from '../../shared/domain/domain-error';
import { statusFor } from './domain-error.status';

// The one place a domain error becomes an HTTP answer. Registered with APP_FILTER in
// routers.module.ts, never in main.ts, so the integration suite runs it too.
@Catch(DomainError)
export class DomainErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainErrorFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(error: DomainError, host: ArgumentsHost): void {
    const status = statusFor(error);
    if (status === HttpStatus.INTERNAL_SERVER_ERROR) this.logger.error(error);
    const message = status === HttpStatus.INTERNAL_SERVER_ERROR ? 'Internal server error' : error.message;
    this.adapterHost.httpAdapter.reply(host.switchToHttp().getResponse<unknown>(), { statusCode: status, message }, status);
  }
}
