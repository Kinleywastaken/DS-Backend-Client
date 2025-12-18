/* eslint-disable prettier/prettier */
// src/utils/verification-multisig.ts
import { verifySignature } from './verification';

/**
 * Verifies a chain of Ed25519 signatures for a multi‑signatory document.
 *
 * Each signer i:
 *   • took the PDF state i (after embedding all prior signatures)
 *   • hashed it → documentHashHex
 *   • then signed that hash → digitalSignatureHex
 *
 * To verify, we simply check each signature against its *own* state‐hash,
 * then confirm that the very last state‐hash equals the hash of the uploaded final PDF.
 *
 * @param initialHashHex - (unused in crypto, but kept for reference)
 * @param signatories - Array in signing order:
 *    { digitalSignatureHex, publicKeyBase58, documentHashHex }
 * @param finalHashHex - The SHA‑256 of the final PDF you upload for verification
 */
export async function verifyMultiSignature(
  initialHashHex: string,
  signatories: Array<{
    digitalSignatureHex: string;
    publicKeyBase58:     string;
    documentHashHex:     string;
  }>,
  finalHashHex: string
): Promise<boolean> {
  // 1) Verify each signature against its own documentHashHex
  for (let i = 0; i < signatories.length; i++) {
    const { digitalSignatureHex, publicKeyBase58, documentHashHex } = signatories[i];
    const ok = verifySignature(documentHashHex, digitalSignatureHex, publicKeyBase58);
    if (!ok) {
      console.error(`⚠️ Signature verification failed at signer #${i+1}`, signatories[i]);
      return false;
    }
  }

  // 2) Make sure the last signer’s documentHashHex is exactly the uploaded final hash
  const lastHash = signatories.length
    ? signatories[signatories.length - 1].documentHashHex
    : initialHashHex;

  if (lastHash !== finalHashHex) {
    console.error(
      `⚠️ Final‐hash mismatch: last signer produced "${lastHash}", but final file is "${finalHashHex}"`
    );
    return false;
  }

  return true;
}
