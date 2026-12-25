import { Test } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { createPrismaMock, type PrismaMock } from '../testing/prisma-mock.js';
import { aUser } from '../testing/fixtures.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaMock;
  const jwt = { signAsync: vi.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    jwt.signAsync.mockReset();
    jwt.signAsync.mockResolvedValue('signed.jwt.token');
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  describe('register', () => {
    const dto = { name: 'Lina', email: 'lina@example.com', password: 'a-long-password' };

    it('stores an argon2 hash, never the password, and makes a customer', async () => {
      prisma.user.create.mockResolvedValue({
        id: 7,
        name: 'Lina',
        email: 'lina@example.com',
        role: 'customer',
      });

      await service.register(dto);

      const data = prisma.user.create.mock.calls[0]![0].data;
      expect(data.role).toBe('customer');
      expect(data.passwordHash).toMatch(/^\$argon2id\$/);
      expect(data.passwordHash).not.toContain('a-long-password');
      expect(await argon2.verify(data.passwordHash, 'a-long-password')).toBe(true);
    });

    it('returns a token for the new user and no password hash', async () => {
      prisma.user.create.mockResolvedValue({
        id: 7,
        name: 'Lina',
        email: 'lina@example.com',
        role: 'customer',
      });

      const result = await service.register(dto);

      expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 7, role: 'customer' });
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('answers 409 when the email is already registered', async () => {
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('returns a token and the public user for the right password', async () => {
      const passwordHash = await argon2.hash('password123');
      prisma.user.findUnique.mockResolvedValue(aUser({ passwordHash }));

      const result = await service.login({
        email: 'sokha@example.com',
        password: 'password123',
      });

      expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 1, role: 'customer' });
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.user).toEqual({
        id: 1,
        name: 'Sokha',
        email: 'sokha@example.com',
        role: 'customer',
      });
    });

    it('answers 401 for a wrong password', async () => {
      const passwordHash = await argon2.hash('password123');
      prisma.user.findUnique.mockResolvedValue(aUser({ passwordHash }));

      await expect(
        service.login({ email: 'sokha@example.com', password: 'wrong-password' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });

    it('gives the same 401 message for an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'password123' }),
      ).rejects.toThrow('Wrong email or password.');
    });
  });
});
