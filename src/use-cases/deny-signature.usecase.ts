/* eslint-disable prettier/prettier */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class DenySignatureUseCase {
  private readonly logger = new Logger('DenySignature');

  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotificationService,
  ) {}

  async execute(documentId: string, holderDid: string) {
    this.logger.log('--- denySignature called ---');

    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      include: { recipients: true },
    });
    if (!document) throw new Error('Document not found');

    const alreadyInteracted = document.recipients.find(
      (r) => r.holderDid === holderDid && (r.signedAt || r.deniedAt)
    );
    if (alreadyInteracted) {
      throw new Error('This holder has already signed or denied the document');
    }

    const recipient = document.recipients.find((r) => !r.signedAt && !r.deniedAt);
    if (!recipient) throw new Error('No eligible recipient to deny for this document');

    await this.prisma.documentRecipient.update({
      where: { id: recipient.id },
      data: {
        deniedAt: new Date(),
        holderDid,
      },
    });

    // Include all signers + the creator (unique + non-empty)
    const emails = Array.from(
      new Set(
        [
          ...document.recipients.map((r) => r.email).filter(Boolean),
          document.creatorEmail || '',
        ].filter(Boolean)
      )
    );

    await this.notify.notifySigningDenied(emails, { name: recipient.name, email: recipient.email });

    return { message: 'Document signing denied and process stopped.' };
  }


}
