import { describe, expect, it } from 'vitest';
import { BusinessRuleError, ConflictError, DomainError, NotFoundError } from '../../../shared/domain/domain-error';
import { statusFor } from '../domain-error.status';

const cases: [DomainError, number][] = [
  [new NotFoundError('missing'), 404],
  [new ConflictError('taken'), 409],
  [new BusinessRuleError('not allowed'), 422],
  [new DomainError('unmapped'), 500],
];

describe('statusFor', () => {
  it.each(cases)('maps %s to %i', (error, status) => {
    expect(statusFor(error)).toBe(status);
  });
});
