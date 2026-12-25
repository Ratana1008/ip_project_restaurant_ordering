import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { JwtService } from '@nestjs/jwt';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createPrismaMock } from '../testing/prisma-mock.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';

// A fake request context: the guards only read the request and the route metadata
function fakeContext(request: Record<string, unknown>) {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function fakeReflector(metadata: Record<string, unknown>) {
  return {
    getAllAndOverride: (key: string) => metadata[key],
  } as unknown as Reflector;
}

describe('JwtAuthGuard', () => {
  const prisma = createPrismaMock();
  const jwt = { verifyAsync: vi.fn() };
  const guard = (metadata: Record<string, unknown> = {}) =>
    new JwtAuthGuard(
      fakeReflector(metadata),
      jwt as unknown as JwtService,
      prisma as unknown as PrismaService,
    );

  beforeEach(() => {
    jwt.verifyAsync.mockReset();
    prisma.user.findUnique.mockReset();
  });

  it('lets a @Public() route through without a token', async () => {
    const request = { headers: {} };
    await expect(guard({ isPublic: true }).canActivate(fakeContext(request))).resolves.toBe(true);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('answers 401 when there is no Authorization header', async () => {
    await expect(guard().canActivate(fakeContext({ headers: {} }))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('answers 401 when the header is not a Bearer token', async () => {
    const request = { headers: { authorization: 'Basic abc' } };
    await expect(guard().canActivate(fakeContext(request))).rejects.toThrow(UnauthorizedException);
  });

  it('answers 401 for a bad or expired token', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    const request = { headers: { authorization: 'Bearer old' } };
    await expect(guard().canActivate(fakeContext(request))).rejects.toThrow(UnauthorizedException);
  });

  it('answers 401 when the user no longer exists', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 9, role: 'customer' });
    prisma.user.findUnique.mockResolvedValue(null);
    const request = { headers: { authorization: 'Bearer good' } };
    await expect(guard().canActivate(fakeContext(request))).rejects.toThrow(UnauthorizedException);
  });

  it('puts the user from the database on the request for a good token', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 1, role: 'admin' }); // the token says admin...
    prisma.user.findUnique.mockResolvedValue({ id: 1, role: 'customer' }); // ...the database says customer
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer good' } };

    await expect(guard().canActivate(fakeContext(request))).resolves.toBe(true);

    expect(request.user).toEqual({ id: 1, role: 'customer' }); // the database wins
  });
});

describe('RolesGuard', () => {
  const guard = (roles?: string[]) => new RolesGuard(fakeReflector({ roles }));

  it('allows every logged-in user when the route names no roles', () => {
    const request = { user: { id: 1, role: 'customer' } };
    expect(guard().canActivate(fakeContext(request))).toBe(true);
  });

  it('allows a role that is on the list', () => {
    const request = { user: { id: 3, role: 'chef' } };
    expect(guard(['chef', 'admin']).canActivate(fakeContext(request))).toBe(true);
  });

  it('answers 403 for a role that is not on the list', () => {
    const request = { user: { id: 1, role: 'customer' } };
    expect(() => guard(['chef', 'admin']).canActivate(fakeContext(request))).toThrow(
      ForbiddenException,
    );
  });

  it('answers 403 when there is no user on the request', () => {
    expect(() => guard(['admin']).canActivate(fakeContext({}))).toThrow(ForbiddenException);
  });
});
