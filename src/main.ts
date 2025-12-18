/* eslint-disable prettier/prettier */
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { join } from 'path';
import * as express from 'express';

async function bootstrap() {
  // Disable Nest's built-in bodyParser so multer can parse multipart
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  // Enable CORS for all origins (you can tighten this later)
  app.enableCors({
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: 'Content-Type,Authorization',
  });

  // Serve static files from UPLOAD_DIR at the URL path UPLOAD_DIR_NAME
  const uploadDir = process.env.UPLOAD_DIR;
  const uploadDirName = (process.env.UPLOAD_DIR_NAME || 'uploads').trim();

  if (uploadDir && uploadDirName) {
    app.use(`/${uploadDirName}`, express.static(uploadDir));
    console.log(`✔ Serving static files from "${uploadDir}" at "/${uploadDirName}"`);
  } else {
    console.warn('⚠ UPLOAD_DIR or UPLOAD_DIR_NAME not set. Static file hosting not enabled.');
  }

  await app.listen(4005);
}
bootstrap();
