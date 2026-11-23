import { HttpStatus } from '@nestjs/common';
import { BusinessRuleError, ConflictError, type DomainError, NotFoundError } from '../../shared/domain/domain-error';

// An unmapped domain error is a 500, on purpose.
export function statusFor(error: DomainError): HttpStatus {
  if (error instanceof NotFoundError) return HttpStatus.NOT_FOUND;
  if (error instanceof ConflictError) return HttpStatus.CONFLICT;
  if (error instanceof BusinessRuleError) return HttpStatus.UNPROCESSABLE_ENTITY;
  return HttpStatus.INTERNAL_SERVER_ERROR;
}
