/* eslint-disable prettier/prettier */
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GetDocumentStatusUseCase {
  private readonly logger = new Logger('GetDocumentStatus');

  constructor(private readonly prisma: PrismaService) {}

  async execute(documentId: string) {
    const doc = await this.prisma.document.findUnique({
      where: { id: documentId },
      include: {
        recipients: {
          orderBy: { order: 'asc' },
          select: {
            id:               true,
            name:             true,
            email:            true,
            order:            true,
            signedAt:         true,
            deniedAt:         true,
            signature:        false,              // do not leak signature
            publicKeyBase58:  false,              // do not leak keys
            documentHash:     true,               // last per-signer hash
          },
        },
      },
    });

    if (!doc) throw new NotFoundException('Document not found');

    // Derive status
    const total = doc.recipients.length;
    const signed = doc.recipients.filter(r => !!r.signedAt).length;
    const denied = doc.recipients.filter(r => !!r.deniedAt).length;
    const pendingList = doc.recipients.filter(r => !r.signedAt && !r.deniedAt);
    const nextSignatory = pendingList.length ? {
      id: pendingList[0].id,
      name: pendingList[0].name,
      email: pendingList[0].email,
      order: pendingList[0].order,
    } : null;

    const overallStatus =
      denied > 0 ? 'DENIED' :
      signed === total && total > 0 ? 'COMPLETED' :
      'IN_PROGRESS';

    return {
      document: {
        id: doc.id,
        name: doc.name,
        creatorName: doc['creatorName'] ?? null,
        creatorEmail: doc['creatorEmail'] ?? null,
        documentViewUrl: doc.documentViewUrl,
        initialHash: doc.initialHash,
        currentHash: doc.hash,
        orgId: doc.orgId,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      },
      status: {
        overall: overallStatus,          // IN_PROGRESS | COMPLETED | DENIED
        counts: {
          total,
          signed,
          pending: total - signed - denied,
          denied,
        },
        nextSignatory,                   // null when completed/denied
      },
      recipients: doc.recipients.map(r => ({
        id: r.id,
        name: r.name,
        email: r.email,
        order: r.order,
        state: r.deniedAt ? 'DENIED' : (r.signedAt ? 'SIGNED' : 'PENDING'),
        signedAt: r.signedAt,
        deniedAt: r.deniedAt,
        documentHashAtThisStep: r.documentHash,
      })),
    };
  }
}
