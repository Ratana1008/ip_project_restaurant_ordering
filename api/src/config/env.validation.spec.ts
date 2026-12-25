import { validateEnv } from './env.validation.js';

const valid = {
  DATABASE_URL: 'postgresql://restaurant:restaurant@localhost:5432/restaurant',
  JWT_SECRET: 'a-secret-that-is-at-least-32-characters-long',
};

describe('validateEnv', () => {
  it('accepts a complete environment and fills in the defaults', () => {
    const env = validateEnv(valid);
    expect(env.PORT).toBe(3001);
    expect(env.WEB_ORIGIN).toBe('http://localhost:5173');
    expect(env.JWT_EXPIRES_IN_SECONDS).toBe(3600);
  });

  it('turns numbers in strings into numbers, like process.env needs', () => {
    const env = validateEnv({ ...valid, PORT: '4000', JWT_EXPIRES_IN_SECONDS: '7200' });
    expect(env.PORT).toBe(4000);
    expect(env.JWT_EXPIRES_IN_SECONDS).toBe(7200);
  });

  it('stops the app when DATABASE_URL is missing', () => {
    expect(() => validateEnv({ JWT_SECRET: valid.JWT_SECRET })).toThrow(/DATABASE_URL/);
  });

  it('stops the app when DATABASE_URL is not a postgres address', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: 'mysql://x' })).toThrow(/DATABASE_URL/);
  });

  it('stops the app when JWT_SECRET is shorter than 32 characters', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'too-short' })).toThrow(/JWT_SECRET/);
  });

  it('stops the app when PORT is not a valid port', () => {
    expect(() => validateEnv({ ...valid, PORT: '99999' })).toThrow(/PORT/);
  });
});
