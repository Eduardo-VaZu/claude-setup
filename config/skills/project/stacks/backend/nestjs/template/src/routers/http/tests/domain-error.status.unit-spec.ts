import { BusinessRuleError, ConflictError, DomainError, NotFoundError } from '../../../shared/domain/domain-error';
import { statusFor } from '../domain-error.status';

describe('statusFor', () => {
  it.each([
    [new NotFoundError('missing'), 404],
    [new ConflictError('taken'), 409],
    [new BusinessRuleError('not allowed'), 422],
    [new DomainError('unmapped'), 500],
  ])('maps %s to %i', (error, status) => {
    expect(statusFor(error)).toBe(status);
  });
});
