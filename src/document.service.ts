/* eslint-disable prettier/prettier */
import { Injectable } from '@nestjs/common';
import { StoreMultiRecipientDocumentUseCase } from './use-cases/store-multi-recipient-document.usecase';
import { CheckDocumentSignatureUseCase } from './use-cases/check-document-signature.usecase';
import { UpdateFinalDocumentUseCase } from './use-cases/update-final-document.usecase';
import { DenySignatureUseCase } from './use-cases/deny-signature.usecase';
import { GetDocumentStatusUseCase } from './use-cases/get-document-status.usecase';


@Injectable()
export class DocumentService {
  constructor(
    private readonly storeMulti: StoreMultiRecipientDocumentUseCase,
    private readonly checkSig:   CheckDocumentSignatureUseCase,
    private readonly updateFin:  UpdateFinalDocumentUseCase,
    private readonly denySig:    DenySignatureUseCase,
    private readonly getStatus:  GetDocumentStatusUseCase,   // NEW

  ) {}

  // keep the same public API used by your controller:

  storeMultiRecipientDocument(
    content: Buffer,
    recipients: any[],
    signaturePlaceholders: any[],
    originalName: string,
    creatorName?: string,
    creatorEmail?: string,
  ) {
    return this.storeMulti.execute(content, recipients, signaturePlaceholders, originalName, creatorName, creatorEmail);
  }

  checkDocumentSignature(content: Buffer) {
    return this.checkSig.execute(content);
  }

  updateFinalDocument(
    documentId: string,
    updatedContent: Buffer,
    newDocumentHash: string,
    signature: string,
    holderDid: string,
    publicKeyBase58: string
  ) {
    return this.updateFin.execute(documentId, updatedContent, newDocumentHash, signature, holderDid, publicKeyBase58);
  }

  denySignature(documentId: string, holderDid: string) {
    return this.denySig.execute(documentId, holderDid);
  }

   getDocumentStatus(documentId: string) {
    return this.getStatus.execute(documentId);
  }


}
