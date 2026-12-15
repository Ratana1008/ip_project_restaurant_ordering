import 'dotenv/config'
import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { AppModule } from './app.module'

async function bootstrap() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('Set JWT_SECRET in api/.env to a random value of at least 32 characters.')
  }
  const app = await NestFactory.create(AppModule)
  app.enableCors({ origin: ['http://localhost:5173'] })
  // 400 for anything that breaks a DTO rule; unknown fields are rejected too.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  await app.listen(process.env.PORT ?? 3001)
}
bootstrap()
