/* eslint-disable prettier/prettier */
import { Injectable, Logger } from '@nestjs/common';
import { EmailService } from '../email.service';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger('NotificationService');

  constructor(private readonly email: EmailService) {}

  async notifyNextSignatory(email: string, documentId: string, payload: any) {
    return this.email.sendNextSignatoryQRCodeEmail(email, documentId, payload);
  }

  async notifyAllSignersFinal(
    recipients: Array<{ email: string; holderDid?: string | null }>,
    doc: { id: string; finalHash: string; viewUrl: string; name: string }
  ) {
    this.logger.debug(`Sending final emails to ${recipients.length} signers`);
    for (const r of recipients) {
      try {
        await this.email.sendFinalDocumentEmail(
          r.email, doc.id, doc.finalHash, doc.viewUrl, doc.name, r.holderDid ?? undefined
        );
      } catch (e) {
        this.logger.warn(`Final email to recipient failed: ${r.email}`, e as any);
      }
    }
  }

  async notifyCreatorFinal(creatorEmail: string, doc: { id: string; finalHash: string; viewUrl: string; name: string }) {
    if (!creatorEmail) return;
    try {
      await this.email.sendFinalDocumentToCreatorEmail(
        creatorEmail, doc.id, doc.finalHash, doc.viewUrl, doc.name
      );
      this.logger.debug(`Final creator email sent: ${creatorEmail}`);
    } catch (e) {
      this.logger.warn(`Final creator email failed: ${creatorEmail}`, e as any);
    }
  }

  

  async notifySigningDenied(recipientsEmails: string[], deniedBy: { name: string; email: string }) {
    return this.email.sendSigningDeniedNotification(recipientsEmails, deniedBy);
  }

  //  creator tracking email
  async notifyCreatorTracking(
    creatorEmail: string,
    input: { documentId: string; documentName: string; totalRecipients: number; trackingUrl: string }
  ) {
    return this.email.sendCreatorTrackingEmail(creatorEmail, input);
  }

}
