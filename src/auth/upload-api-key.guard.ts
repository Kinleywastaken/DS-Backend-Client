/* eslint-disable prettier/prettier */
import {
  CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException,
} from '@nestjs/common';
import { Request } from 'express';
import { timingSafeEqual, createHash } from 'crypto';

function getHeaderApiKey(req: Request): string | null {
  // Prefer x-api-key
  const hk = (req.headers['x-api-key'] || req.headers['X-API-Key']) as string | undefined;
  if (hk && typeof hk === 'string' && hk.trim()) return hk.trim();

  // Fallback: Authorization: ApiKey <key>
  const auth = req.headers['authorization'];
  if (typeof auth === 'string') {
    const [scheme, value] = auth.split(' ');
    if (scheme?.toLowerCase() === 'apikey' && value?.trim()) return value.trim();
  }
  return null;
}

function constantTimeEqual(a: string, b: string): boolean {
  // Compare SHA-256 digests (fixed length) to avoid length leaks and keep code simple
  const dh = (s: string) => createHash('sha256').update(s, 'utf8').digest();
  const da = dh(a);
  const db = dh(b);
  try { return timingSafeEqual(da, db); } catch { return false; }
}

@Injectable()
export class UploadApiKeyGuard implements CanActivate {
  private readonly allowedKeys: string[];

  constructor() {
    // Comma-separated list from env; supports multiple org keys if needed
    // Example: UPLOAD_API_KEYS="keyA,keyB,keyC"
    const raw = process.env.UPLOAD_API_KEYS || process.env.API_KEY || '';
    this.allowedKeys = raw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();

    if (!this.allowedKeys.length) {
      // Guard is enabled but no keys configured → fail closed
      throw new ForbiddenException('Upload API is disabled (no keys configured)');
    }

    const incoming = getHeaderApiKey(req);
    if (!incoming) {
      throw new UnauthorizedException('Missing API key (x-api-key or Authorization: ApiKey <key>)');
    }

    const ok = this.allowedKeys.some(k => constantTimeEqual(incoming, k));
    if (!ok) {
      throw new ForbiddenException('Invalid API key');
    }

    return true;
  }
}
