/* eslint-disable prettier/prettier */
// src/utils/verification.ts
import * as nacl from 'tweetnacl';
import bs58 from 'bs58';

/**
 * Verifies a single Ed25519 signature using TweetNaCl.
 *
 * @param messageHex        Hex‑encoded message (the SHA‑256 digest of the PDF state)
 * @param signatureHex      Hex‑encoded Ed25519 signature over that message
 * @param publicKeyBase58   Base58‑encoded Ed25519 public key
 * @returns true if the signature is valid, false otherwise
 */
export function verifySignature(
  messageHex: string,
  signatureHex: string,
  publicKeyBase58: string
): boolean {
  // turn hex into Uint8Arrays
  const msg    = Uint8Array.from(Buffer.from(messageHex,   'hex'));
  const sig    = Uint8Array.from(Buffer.from(signatureHex, 'hex'));
  const pubKey = Uint8Array.from(bs58.decode(publicKeyBase58));

  // this must be detached.verify, not verify over the previous state
  return nacl.sign.detached.verify(msg, sig, pubKey);
}
