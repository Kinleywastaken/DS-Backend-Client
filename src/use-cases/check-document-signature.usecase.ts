/* eslint-disable prettier/prettier */
import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { verifyMultiSignature } from '../utils/verification-multisig';
import { verifySignature } from '../utils/verification';
import { UsageReportingService } from '../usage/usage-reporting.service';

@Injectable()
export class CheckDocumentSignatureUseCase {
  private readonly logger = new Logger('CheckDocumentSignature');

  constructor(
    private readonly prisma: PrismaService,
    private readonly usage: UsageReportingService,
  ) {}

  private hashDocument(content: Buffer): string {
    return createHash('sha256').update(content).digest('hex');
  }
  private resolveOrgIdForUsage(doc?: { orgId?: string } | null): string {
    return doc?.orgId ?? process.env.ORGANIZATION_ID ?? 'UNKNOWN';
  }

  async execute(content: Buffer): Promise<any> {
    this.logger.log('--- checkDocumentSignature start ---');

    const finalHash = this.hashDocument(content);

    const doc = await this.prisma.document.findFirst({
      where: { hash: finalHash },
      include: {
        recipients: {
          orderBy: { order: 'asc' },
          select: {
            name:            true,
            email:           true,
            signature:       true,
            publicKeyBase58: true,
            documentHash:    true,
            signedAt:        true,
            order:           true,
          },
        },
      },
    });

    const orgIdForUsage = this.resolveOrgIdForUsage(doc);

    if (!doc) {
      this.usage.reportVerification({
        orgId:       orgIdForUsage,
        documentId:  '',
        finalHash,
        valid:       false,
        signerCount: 0,
        verifiedAt:  new Date().toISOString(),
      });
      return { error: 'Document not found or may have been altered.', orgId: null };
    }

    if (!doc.initialHash) {
      this.usage.reportVerification({
        orgId:       orgIdForUsage,
        documentId:  doc.id,
        finalHash,
        valid:       false,
        signerCount: doc.recipients.length,
        verifiedAt:  new Date().toISOString(),
      });
      return { error: 'Initial hash missing', orgId: doc.orgId ?? null };
    }

    const sorted = [...doc.recipients].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const signatories = await Promise.all(
      sorted.map(async (r) => {
        let valid = false;
        if (r.signature && r.publicKeyBase58 && r.documentHash) {
          try {
            valid = await verifySignature(r.documentHash, r.signature, r.publicKeyBase58);
          } catch (e) {
            this.logger.error(`Error verifying signature for ${r.name}: ${e}`);
          }
        }
        return {
          name:           r.name,
          email:          r.email,
          signedAt:       r.signedAt,
          validSignature: valid,
        };
      })
    );

    const chain = sorted
      .filter((r) => r.signature && r.publicKeyBase58 && r.documentHash)
      .map((r) => ({
        digitalSignatureHex: r.signature as string,
        publicKeyBase58:     r.publicKeyBase58 as string,
        documentHashHex:     r.documentHash as string,
      }));

    let overallValid = false;
    try {
      overallValid = await verifyMultiSignature(doc.initialHash!, chain, finalHash);
    } catch (e) {
      this.logger.error('Error during multi-signature verification:', e);
    }
    this.logger.log(`Overall chain valid? ${overallValid}`);

    this.usage.reportVerification({
      orgId:       orgIdForUsage,
      documentId:  doc.id,
      finalHash,
      valid:       overallValid,
      signerCount: signatories.length,
      verifiedAt:  new Date().toISOString(),
    });

    return {
      documentId:     doc.id,
      orgId:          doc.orgId,
      validSignature: overallValid,
      initialHash:    doc.initialHash,
      finalHash,
      signatories,
    };
  }
}
