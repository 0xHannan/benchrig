import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

function validateProductionEnv() {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }
  const jwtSecret = process.env.JWT_SECRET;
  if (
    !jwtSecret ||
    jwtSecret === 'dev-secret-change-in-production' ||
    jwtSecret.length < 32
  ) {
    throw new Error(
      'FATAL: JWT_SECRET must be set to a non-default value of at least 32 characters in production.',
    );
  }
  const corsOrigin = process.env.CORS_ORIGIN;
  if (!corsOrigin || !corsOrigin.trim()) {
    throw new Error(
      'FATAL: CORS_ORIGIN must be explicitly set in production.',
    );
  }
}

async function bootstrap() {
  validateProductionEnv();

  const app = await NestFactory.create(AppModule);

  app.use(helmet());

  app.setGlobalPrefix('api');

  const corsOrigin = process.env.CORS_ORIGIN;
  app.enableCors({
    origin: corsOrigin ? corsOrigin.split(',').map((o) => o.trim()) : true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  const port = parseInt(process.env.PORT || '3000', 10);
  await app.listen(port);
}
void bootstrap();
