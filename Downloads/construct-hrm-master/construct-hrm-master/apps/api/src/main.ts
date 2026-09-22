import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
  });
  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  });
  process.on('SIGINT', () => {
    console.log('Received SIGINT');
  });
  process.on('SIGTERM', () => {
    console.log('Received SIGTERM');
  });
  process.on('exit', (code) => {
    console.log(`Process exited with code: ${code}`);
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Application successfully listening on port ${port}`);

  // Keep event loop actively engaged in background daemon mode
  setInterval(() => {}, 30000);
}
await bootstrap();
