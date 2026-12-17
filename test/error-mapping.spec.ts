import type { ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ForbiddenError } from '../src/domain/errors/domain-errors.js';
import { DomainExceptionFilter } from '../src/interface/http/domain-exception.filter.js';

describe('Phase G2.2 — Reserved error code mapping', () => {
  it('DomainExceptionFilter maps ForbiddenError to HTTP 200 + { ok: false, error: { code: "forbidden", message } }', () => {
    const filter = new DomainExceptionFilter();
    const send = vi.fn();
    const status = vi.fn().mockReturnValue({ send });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
      }),
    } as unknown as ArgumentsHost;

    filter.catch(new ForbiddenError('Role is banned from this action.'), host);

    expect(status).toHaveBeenCalledWith(200);
    expect(send).toHaveBeenCalledWith({
      ok: false,
      error: {
        code: 'forbidden',
        message: 'Role is banned from this action.',
      },
    });
  });
});
