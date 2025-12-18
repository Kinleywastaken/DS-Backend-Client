/* eslint-disable prettier/prettier */
import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import * as QRCode from 'qrcode';
import { lastValueFrom } from 'rxjs';

@Injectable()
export class VcIssuanceService {
  private readonly logger = new Logger(VcIssuanceService.name);

  // Read URLs & creds from .env
  private authUrl       = process.env.NDI_AUTH_URL!;
  private issuerUrl     = process.env.NDI_ISSUER_URL!;
  private clientId      = process.env.NDI_CLIENT_ID!;
  private clientSecret  = process.env.NDI_CLIENT_SECRET!;
  private grantType     = process.env.NDI_GRANT_TYPE!;
  private schemaId      = process.env.NDI_SCHEMA_ID!;

  constructor(private readonly httpService: HttpService) {}

  // 1) Call the auth API and return the access token */
  private async authenticate(): Promise<string> {
    this.logger.log('Authenticating with Bhutan NDI…');
    const body = {
      client_id:     this.clientId,
      client_secret: this.clientSecret,
      grant_type:    this.grantType,
    };
    const resp$ = this.httpService.post(this.authUrl, body);
    const resp  = await lastValueFrom(resp$);
    return resp.data.access_token;
  }

  /**
   * 2) Issue the VC by calling the issuer endpoint, then turn
   *    the returned credInviteURL into a QR-code buffer.
   */
  // src/vc-issuance.service.ts
async issueDocumentVc(
    documentId: string,
    documentHash: string,
    documentLink: string,
    holderDid: string

  ): Promise<{ qrBuffer: Buffer; deepLink: string }> {
    const token = await this.authenticate();
    const payload = {
      credentialData: {
        "Document ID":   documentId,
        "Document Hash": documentHash,
        "Document Link": documentLink,
      },
      schemaId: this.schemaId,
      holderDID: holderDid,
    };
  
    const resp$ = this.httpService.post(
      this.issuerUrl,
      payload,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const resp = await lastValueFrom(resp$);
  
    // **1. Inspect the actual response**
    this.logger.debug('Issuance API response:', JSON.stringify(resp.data));
  
    // **2. Pull out the invite URL**
    const inviteUrl = resp.data?.data?.credInviteURL;
    const deepLink  = resp.data?.data?.deepLinkURL;
    console.log(deepLink);
    if (!inviteUrl || typeof inviteUrl !== 'string') {
      this.logger.error('Invalid credInviteURL in issuance response', resp.data);
      throw new Error('Invalid or missing credInviteURL from issuance API');
    }

    if (!deepLink || typeof deepLink !== 'string') {
      this.logger.error('Missing deepLink in issuance response', resp.data);
      throw new Error('Missing deepLink from issuance API');
    }
  
    const qrBuffer = await QRCode.toBuffer(inviteUrl);

    return {
      qrBuffer,
      deepLink,
    };
  }
  
}
