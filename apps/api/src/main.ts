import * as dotenv from 'dotenv';
import * as path from 'path';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/exception.filter';
import { EnvelopeInterceptor } from './common/envelope.interceptor';

// Load the root Health-System .env file
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

function resolveCorsOrigins(): string[] {
  const raw = process.env.WEB_ORIGIN;
  const origins = raw?.split(',').map((o) => o.trim()).filter(Boolean);
  if (!origins || origins.length === 0) {
    // #4 — fail closed: never silently reflect arbitrary origins with credentials.
    throw new Error(
      'WEB_ORIGIN is not set. Refusing to start with permissive CORS. ' +
        'Set WEB_ORIGIN to a comma-separated allowlist (e.g. http://localhost:3000).',
    );
  }
  return origins;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: resolveCorsOrigins(),
      credentials: true,
    },
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new EnvelopeInterceptor());

  // #5 — no document-level auth requirement, so public routes
  // (e.g. POST /emergency/requests) don't render a lock in Swagger.
  // Protected controllers keep their lock via their own @ApiBearerAuth().
  const cfg = new DocumentBuilder()
    .setTitle('ECP API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(
    '/docs',
    app,
    SwaggerModule.createDocument(app, cfg),
    {
      swaggerOptions: {
        persistAuthorization: true,
      },
    },
  );

  await app.listen(Number(process.env.PORT ?? 3001));
}

bootstrap();