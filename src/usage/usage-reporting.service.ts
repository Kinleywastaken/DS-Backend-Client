/* eslint-disable prettier/prettier */
import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { createHmac, randomUUID } from 'crypto';

@Injectable()
export class UsageReportingService {
  private readonly logger = new Logger('UsageReportingService');

  constructor(private readonly http: HttpService) {}

  reportVerification(input: {
    orgId: string;           // 'UNKNOWN' when not found
    documentId: string;      // '' when not found
    finalHash: string;
    valid: boolean;          // true => VALID, false => INVALID
    signerCount: number;
    verifiedAt: string;      // ISO
  }): void {
    const base = (process.env.CORE_USAGE_URL || '').replace(/\/+$/, '');
    if (!base && !process.env.CORE_USAGE_FULL_URL) {
      this.logger.warn('CORE_USAGE_URL/CORE_USAGE_FULL_URL not set; skipping usage push');
      return;
    }

    const url = process.env.CORE_USAGE_FULL_URL
      ?? `${base}/digital-signature/v1/verification`;

    const bodyObj = {
      orgId:       input.orgId,
      documentId:  input.documentId,
      finalHash:   input.finalHash,
      result:      input.valid ? 'VALID' : 'INVALID',
      signerCount: input.signerCount,
      verifiedAt:  input.verifiedAt,
      eventId:     randomUUID(),
    };

    const safeLogBody = {
      ...bodyObj,
      finalHash: bodyObj.finalHash ? `${bodyObj.finalHash.slice(0, 12)}…` : '',
    };

    const body   = JSON.stringify(bodyObj);
    const secret = process.env.CORE_USAGE_SECRET || '';
    const sigHex = createHmac('sha256', secret).update(body).digest('hex');

    this.logger.debug(`Posting verification usage → url=${url} body=${JSON.stringify(safeLogBody)}`);

    this.http.post(url, body, {
      headers: {
        'Content-Type': 'application/json',
        'X-Hub-Signature-256': `sha256=${sigHex}`,
        'X-Signature':         `sha256=${sigHex}`,
        'X-Signature-Timestamp': new Date().toISOString(),
      },
      timeout: 3000,
    })
    .subscribe({
      next: () => {
        this.logger.debug(`Pushed verification usage to Core (${url}) body=${JSON.stringify(safeLogBody)}`);
      },
      error: (err) => {
        const status = err?.response?.status;
        const data   = err?.response?.data;
        const shortData = typeof data === 'string' && data.length > 300 ? data.slice(0, 300) + '…' : data;

        this.logger.warn(
          `Usage push failed: url=${url} status=${status} coreBody=${JSON.stringify(shortData)} sent=${JSON.stringify(safeLogBody)}`
        );
      },
    });
  }
}
