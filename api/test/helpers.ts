import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase, SEED_PASSWORD } from '../prisma/seed-data.js';

export interface TestApp {
  app: NestExpressApplication;
  http: ReturnType<typeof request>;
}

// Starts the whole app against the test database (see .env.test) and resets it to the seed data
export async function startApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  await resetDatabase(app.get(PrismaService));
  return { app, http: request(app.getHttpServer()) };
}

// Seed accounts. Ids: sokha 1, dara 2, vanna 3, ratana 4, bopha 5, sophea 6
export const accounts = {
  sokha: 'sokha@example.com', // customer, owns orders 1, 3, 6
  dara: 'dara@example.com', // customer, owns orders 2, 7
  vanna: 'vanna@example.com', // chef
  ratana: 'ratana@example.com', // admin
} as const;

// Log in once per account and reuse the token: the reset recreates the same users with the same ids
const tokens = new Map<string, string>();
export async function bearer(http: TestApp['http'], email: string): Promise<string> {
  let token = tokens.get(email);
  if (!token) {
    const res = await http
      .post('/auth/login')
      .send({ email, password: SEED_PASSWORD })
      .expect(200);
    token = `Bearer ${res.body.accessToken}`;
    tokens.set(email, token);
  }
  return token;
}
