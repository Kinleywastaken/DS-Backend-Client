/* eslint-disable prettier/prettier */
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DocumentController } from './document.controller';
import { DocumentService } from './document.service';

import { MulterModule } from '@nestjs/platform-express';
import { ServeStaticModule } from '@nestjs/serve-static';
import * as multer from 'multer';
import { join } from 'path';

import { EmailModule } from './email.module';
import { HttpModule } from '@nestjs/axios';
import { PrismaService } from './prisma/prisma.service';

import { UploadApiKeyGuard } from './auth/upload-api-key.guard';

// NEW helpers
import { NotificationService } from './notifications/notification.service';
import { UsageReportingService } from './usage/usage-reporting.service';

// NEW use-cases
import { StoreMultiRecipientDocumentUseCase } from './use-cases/store-multi-recipient-document.usecase';
import { CheckDocumentSignatureUseCase } from './use-cases/check-document-signature.usecase';
import { UpdateFinalDocumentUseCase } from './use-cases/update-final-document.usecase';
import { DenySignatureUseCase } from './use-cases/deny-signature.usecase';
import { GetDocumentStatusUseCase } from './use-cases/get-document-status.usecase';


@Module({
  imports: [
    // for file uploads
    MulterModule.register({
      storage: multer.memoryStorage(),
    }),

    // serve the uploads folder at /uploads
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'uploads'),
      serveRoot: '/uploads',
    }),

    // your existing email module (should export EmailService)
    EmailModule,

    // needed for UsageReportingService (HttpService)
    HttpModule.register({
      timeout: 5000,
    }),
  ],
  controllers: [AppController, DocumentController],
  providers: [
    AppService,
    PrismaService,

    // Facade service (controller calls this)
    DocumentService,

    // Guards you use with @UseGuards(...)
    UploadApiKeyGuard,

    // Helpers
    NotificationService,
    UsageReportingService,

    // Use-cases (split logic)
    StoreMultiRecipientDocumentUseCase,
    CheckDocumentSignatureUseCase,
    UpdateFinalDocumentUseCase,
    DenySignatureUseCase,
    GetDocumentStatusUseCase, // <— NEW

  ],
})
export class AppModule {}
