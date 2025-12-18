/* eslint-disable prettier/prettier */
import { Injectable, Logger } from '@nestjs/common';
import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class UpdateFinalDocumentUseCase {
  private readonly logger = new Logger('UpdateFinalDocument');

  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotificationService,
  ) {}

  async execute(
    documentId: string,
    updatedContent: Buffer,
    newDocumentHash: string,
    signature: string,
    holderDid: string,
    publicKeyBase58: string
  ) {
    this.logger.log('--- updateFinalDocument start ---');

    const existingDoc = await this.prisma.document.findUnique({
      where: { id: documentId },
      include: { recipients: true },
    });
    if (!existingDoc) throw new Error('Document not found');

    const pending = existingDoc.recipients
      .filter((r) => !r.signedAt)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!pending.length) throw new Error('No pending signatory found');

    const currentSignatory = pending[0];

    const alreadyInteracted = existingDoc.recipients.find(
      (r) => r.holderDid === holderDid && (r.signedAt || r.deniedAt)
    );
    if (alreadyInteracted) {
      throw new Error('This holder has already signed or denied the document');
    }

    if (currentSignatory.signedAt) {
      throw new Error('This recipient has already signed');
    }

    const uploadDir = process.env.UPLOAD_DIR || join(__dirname, '..', '..', 'uploads');
    if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });

    const savedFileName = existingDoc.name;
    const newFilePath = join(uploadDir, savedFileName);
    writeFileSync(newFilePath, updatedContent);
    this.logger.log('Saved updated file to:', newFilePath);

    const frontendUrl = process.env.FRONTEND_URL;
    const uploadFolderName = process.env.UPLOAD_DIR_NAME || 'uploads';
    const newDocumentViewUrl = `${frontendUrl}/${uploadFolderName}/${savedFileName}`;

    const updatedDoc = await this.prisma.document.update({
      where: { id: documentId },
      data: {
        hash: newDocumentHash,
        filePath: newFilePath,
        documentViewUrl: newDocumentViewUrl,
      },
    });

    await this.prisma.documentRecipient.update({
      where: { id: currentSignatory.id },
      data: {
        signature,
        signedAt: new Date(),
        holderDid,
        publicKeyBase58,
        documentHash: newDocumentHash,
      },
    });

    const updatedRecipients = await this.prisma.documentRecipient.findMany({
      where: { documentId },
      orderBy: { order: 'asc' },
    });

    const nextPending = updatedRecipients.find((r) => !r.signedAt);

    
    const responseObject = {
      documentId: updatedDoc.id,
      newDocumentHash,
      documentViewUrl: newDocumentViewUrl,
      orgId: updatedDoc.orgId,
      totalRecipients: updatedRecipients.length,
      nextSignatory: nextPending
        ? {
            id: nextPending.id,
            name: nextPending.name,
            email: nextPending.email,
            signatureCoordinates: nextPending.signatureCoordinates,
            order: nextPending.order,
            cid: nextPending.cid,
          }
        : null,
      message: 'Document updated successfully',
    };

    try {
      if (nextPending) {
        this.logger.log('Sending QR email to next signatory...');
        await this.notify.notifyNextSignatory(nextPending.email, updatedDoc.id, responseObject);
      } else {
        this.logger.log('Sending final email to all recipients...');
        await this.notify.notifyAllSignersFinal(
          updatedRecipients.map((r) => ({ email: r.email, holderDid: r.holderDid })),
          { id: updatedDoc.id, finalHash: newDocumentHash, viewUrl: newDocumentViewUrl, name: updatedDoc.name }
        );

        if (updatedDoc.creatorEmail) {
          const duplicate = updatedRecipients.some(
            (r) => (r.email || '').toLowerCase() === updatedDoc.creatorEmail!.toLowerCase()
          );
          if (!duplicate) {
            await this.notify.notifyCreatorFinal(updatedDoc.creatorEmail, {
              id: updatedDoc.id,
              finalHash: newDocumentHash,
              viewUrl: newDocumentViewUrl,
              name: updatedDoc.name,
            });
          }
        }
      }
    } catch (e) {
      this.logger.error('Error sending notification emails:', e);
    }

    this.logger.log('--- updateFinalDocument end ---');
    return responseObject;
  }
}
