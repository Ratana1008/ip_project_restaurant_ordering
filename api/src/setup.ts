import { ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { PrismaExceptionFilter } from './common/prisma-exception.filter.js';
import { requestLogger } from './common/request-logger.js';

// Shared by main.ts and the e2e tests, so tests run the app exactly as it runs for real
export function configureApp(app: NestExpressApplication) {
  const config = app.get(ConfigService);

  if (config.get('NODE_ENV') !== 'test') app.use(requestLogger);

  // Validate every request body and query against its DTO class: 400 when it does not fit
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties that are not in the DTO...
      forbidNonWhitelisted: true, // ...or rather, refuse the request with 400
      transform: true, // turn the plain JSON into an instance of the DTO
    }),
  );

  // Known Prisma errors become 404 / 409 in the same format as every other error:
  // { statusCode, message, error }
  app.useGlobalFilters(
    new PrismaExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
  );

  // Only our own front end may read responses from the browser
  app.enableCors({ origin: config.get('WEB_ORIGIN') });

  // API documentation at /docs (and the raw JSON at /docs-json).
  // The "Authorize" button takes the accessToken from POST /auth/login.
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Restaurant Ordering API')
      .setDescription(
        'Menu, orders and login for the Table Ticket restaurant app. Log in with POST /auth/login, then press Authorize and paste the accessToken.',
      )
      .setVersion('0.4.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('docs', app, document);
}
