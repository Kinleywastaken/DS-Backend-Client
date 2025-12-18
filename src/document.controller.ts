/* eslint-disable prettier/prettier */
import { Controller, Post, UploadedFile, UseInterceptors, Body, BadRequestException,  NotFoundException,
  ConflictException, UseGuards,Get, Param } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentService } from './document.service';
import { UploadApiKeyGuard } from './auth/upload-api-key.guard'; // <- add this (fix path)


@Controller('documents')
export class DocumentController {
  constructor(private readonly documentService: DocumentService) {}

  // Upload & initialize multi‐recipient document
  @Post('upload')
  @UseGuards(UploadApiKeyGuard) // <- protect this endpoint only
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: {
      recipients: string;
      signaturePlaceholders: string;
      creator?: string;                 // JSON string: { name, email }
    }
  ) {
    console.log('--- upload called ---');
    console.log('file:', {
      originalname: file?.originalname,
      size: file?.size,
    });
    console.log('body:', body);

    if (!file || !file.buffer) {
      throw new BadRequestException('No file provided');
    }

    let recipients: any[];
    let signaturePlaceholders: any[];
    let creator: { name?: string; email?: string } | undefined;
    try {
      recipients = JSON.parse(body.recipients);
      signaturePlaceholders = JSON.parse(body.signaturePlaceholders);
      creator = body.creator ? JSON.parse(body.creator) : undefined;

    } catch (e) {
      throw new BadRequestException('Invalid JSON for recipients or signaturePlaceholders');
    }

    if (!recipients.length || !signaturePlaceholders.length) {
      throw new BadRequestException('Missing recipients or signaturePlaceholders');
    }

    const result = await this.documentService.storeMultiRecipientDocument(
      file.buffer,
      recipients,
      signaturePlaceholders,
      file.originalname,
      creator?.name,
      creator?.email,
    );
   // console.log('storeMultiRecipientDocument result:', result);

    return {
      ...result,
      message: 'Document uploaded successfully',
    };
  }

  // Verify a final signed document by uploading it
  @Post('check-signature')
  @UseGuards(UploadApiKeyGuard) // ✅ Protect this route too
  @UseInterceptors(FileInterceptor('file'))
  async checkDocumentSignature(@UploadedFile() file: Express.Multer.File) {
    console.log('--- check-signature called ---');
    if (!file || !file.buffer) {
      throw new BadRequestException('No file provided');
    }
    const result = await this.documentService.checkDocumentSignature(file.buffer);
    console.log('checkDocumentSignature result:', result);
    return result;
  }

  // Receive an updated (signed) document from mobile app
  @Post('update-final')
  @UseInterceptors(FileInterceptor('file'))
  async updateFinalDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: {
      documentId: string;
      newDocumentHash: string;
      signature?: string;
      holderDid: string;
      publicKeyBase58: string;
      deny?: string;
    }
  ) {
    console.log('--- update-final called ---');
    console.log('file.originalname:', file?.originalname);
    console.log('file.size:', file?.size);
    console.log('body:', body);

   
    const { documentId, newDocumentHash, signature, holderDid, publicKeyBase58,deny } = body;

    //deny flow
     if (deny === 'true') {
    try {
      const result = await this.documentService.denySignature(documentId, holderDid);
      return { ...result, status: 'denied' };
    } catch (err) {
      console.error('denySignature error:', err);
      throw new BadRequestException('Failed to handle denial');
    }
  }

  //signing flow

   if (!file || !file.buffer) {
      throw new BadRequestException('No file provided');
    }

    if (!documentId || !newDocumentHash || !signature || !holderDid || !publicKeyBase58) {
      throw new BadRequestException('Missing required fields');
    }

    try {
      const result = await this.documentService.updateFinalDocument(
        documentId,
        file.buffer,
        newDocumentHash,
        signature,
        holderDid,
        publicKeyBase58
      );
     // console.log('updateFinalDocument result:', result);
      return { ...result, message: 'Document updated successfully' };
    } catch (err) {
      console.error('updateFinalDocument threw:', err);

      // If the document ID didn’t exist
      if (err.message === 'Document not found') {
        throw new NotFoundException('No document with that ID');

      // If everyone’s already signed
    } else if (err.message === 'This recipient has already signed') {
      throw new ConflictException('Recipient has already signed this document');

    } else if (err.message === 'This holder has already signed the document') {
      throw new ConflictException('This signer has already completed their signature');
    

      // pass through any other Nest-style HTTP exceptions
      } else if (err.getStatus && err.getResponse) {
        throw err;

      // fallback to generic 500
      } else {
        throw new BadRequestException('Could not process signature update');
      }
    }

    }

  @Get('status/:documentId')
  @UseGuards(UploadApiKeyGuard) // protect with same API-key guard
  async getStatus(@Param('documentId') documentId: string) {
    return this.documentService.getDocumentStatus(documentId);
  }
  }

