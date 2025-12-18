/* eslint-disable prettier/prettier */
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class StoreMultiRecipientDocumentUseCase {
  private readonly logger = new Logger('StoreMultiRecipientDoc');

  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotificationService,
  ) {}

  private hashDocument(content: Buffer): string {
    return createHash('sha256').update(content).digest('hex');
  }
  private hashContent(content: string): string {
    return createHash('sha256').update(content).digest('hex');
  }

  async execute(
    content: Buffer,
    recipients: any[],
    signaturePlaceholders: any[],
    originalName: string,
    creatorName?: string,
    creatorEmail?: string,
  ) {
    this.logger.log('--- storeMultiRecipientDocument start ---');
    const documentHash = this.hashDocument(content);
    const orgId = process.env.ORGANIZATION_ID;
    if (!orgId) throw new Error('Missing ORGANIZATION_ID');

    const frontendUrl = process.env.FRONTEND_URL;
    const uploadDir = process.env.UPLOAD_DIR || join(__dirname, '..', '..', 'uploads');
    if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });

    const filePath = join(uploadDir, originalName);
    writeFileSync(filePath, content);
    this.logger.log('Saved file to:', filePath);

    const uploadFolderName = process.env.UPLOAD_DIR_NAME || 'uploads';
    const documentViewUrl = `${frontendUrl}/${uploadFolderName}/${originalName}`;

    const document = await this.prisma.document.create({
      data: {
        name: originalName,
        initialHash: documentHash,
        hash: documentHash,
        filePath,
        documentViewUrl,
        orgId,
        creatorName:  creatorName || null,
        creatorEmail: creatorEmail || null,
      },
      include: { recipients: true },
    });

    for (const rec of recipients) {
      if (!rec?.cid || typeof rec.cid !== 'string') {
        throw new BadRequestException('Each recipient must include a "cid" (string).');
      }
      const hashedCid = this.hashContent(rec.cid);
      const placeholder = signaturePlaceholders.find((p) => p.recipientId === rec.id);
      if (!placeholder) {
        this.logger.warn('No placeholder for recipient', rec.id);
        continue;
      }

      await this.prisma.documentRecipient.create({
        data: {
          documentId: document.id,
          recipientId: rec.id,
          name: rec.name,
          email: rec.email,
          cid: hashedCid,
          order: placeholder.order,
          signatureCoordinates: placeholder,
        },
      });
    }

    const updated = await this.prisma.document.findUnique({
      where: { id: document.id },
      include: { recipients: true },
    });

    // 📨 Notify first signatory
    const sortedRecipients = updated.recipients.sort((a, b) => (a.order || 0) - (b.order || 0));
    const firstRecipient = sortedRecipients[0];

    if (firstRecipient) {
      this.logger.log('Sending QR email to first signatory...');
      await this.notify.notifyNextSignatory(firstRecipient.email, document.id, {
        documentId: document.id,
        newDocumentHash: documentHash,
        documentViewUrl,
        orgId,
        totalRecipients: sortedRecipients.length,
        nextSignatory: {
          id: firstRecipient.id,
          name: firstRecipient.name,
          email: firstRecipient.email,
          signatureCoordinates: firstRecipient.signatureCoordinates,
          order: firstRecipient.order,
          cid: firstRecipient.cid,
        },
        message: 'Document ready for signing',
      });
    }

    // After notifying first signatory...
if (document.creatorEmail) {
  await this.notify.notifyCreatorTracking(document.creatorEmail, {
    documentId: document.id,
    documentName: document.name,
    totalRecipients: sortedRecipients.length,
    // Link choices:
    // Backend API (raw JSON): `${process.env.BACKEND_URL}/documents/status/${document.id}`
    // or a Frontend page that calls the API:
    trackingUrl: `${process.env.FRONTEND_URL}/track/${document.id}`,
  });
}




    this.logger.log('---storeMultiRecipientDocument end ---');
    return {
      documentId: updated.id,
      documentHash,
      documentViewUrl,
      orgId,
      recipients: updated.recipients,
    };
  }
}
