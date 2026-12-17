export type ErrorCode =
  | 'forbidden'
  | 'not_found'
  | 'invalid_request'
  | 'needs_clarification';

export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;
  abstract readonly httpStatus: number;

  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class ForbiddenError extends DomainError {
  readonly code = 'forbidden' as const;
  readonly httpStatus = 403;

  constructor(message = 'You are not allowed to perform this action.') {
    super(message);
  }
}

export class NotFoundError extends DomainError {
  readonly code = 'not_found' as const;
  readonly httpStatus = 404;

  constructor(message = 'The requested resource was not found.') {
    super(message);
  }
}

export class InvalidRequestError extends DomainError {
  readonly code = 'invalid_request' as const;
  readonly httpStatus = 400;

  constructor(message = 'The request is invalid.') {
    super(message);
  }
}

export class NeedsClarificationError extends DomainError {
  readonly code = 'needs_clarification' as const;
  readonly httpStatus = 400;

  constructor(message = 'More information is needed to complete this request.') {
    super(message);
  }
}
