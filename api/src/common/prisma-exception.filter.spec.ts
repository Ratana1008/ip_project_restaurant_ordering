import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { toHttpException } from './prisma-exception.filter.js';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('db error', {
    code,
    clientVersion: 'test',
  });
}

describe('toHttpException', () => {
  it('turns a unique-constraint error into 409', () => {
    expect(toHttpException(prismaError('P2002'))).toBeInstanceOf(ConflictException);
  });

  it('turns a foreign-key error into 409', () => {
    expect(toHttpException(prismaError('P2003'))).toBeInstanceOf(ConflictException);
  });

  it('turns a record-not-found error into 404', () => {
    expect(toHttpException(prismaError('P2025'))).toBeInstanceOf(NotFoundException);
  });

  it('leaves unknown error codes alone, so they stay a 500', () => {
    expect(toHttpException(prismaError('P9999'))).toBeUndefined();
  });
});
