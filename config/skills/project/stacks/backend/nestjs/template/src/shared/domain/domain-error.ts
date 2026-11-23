// What a handler throws. They know nothing about HTTP: the edge maps each kind to a status.
export class DomainError extends Error {
  override readonly name: string = new.target.name;
}

export class NotFoundError extends DomainError {}

export class ConflictError extends DomainError {}

export class BusinessRuleError extends DomainError {}
