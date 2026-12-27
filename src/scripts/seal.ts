// The outer seal of every Umbra message, byte for byte the app's (QueueSeal in
// Lentach/Umbra), done by the visitor's own browser:
//
//   key   = HKDF-SHA256(X25519(eph, sealPub), salt = 32 zeros,
//             info = "umbra.box.seal.v1" 0x00 ‖ ephPub ‖ sealPub, 32)
//   blob  = 0x01 ‖ ephPub(32) ‖ IV(12) ‖ AES-256-GCM(frame) ‖ tag(16)
//   frame = uint32be(len) ‖ body ‖ zeros
//
// In the app the body is the Signal message; here it is the typed text itself.
export const BLOB_BYTES = 16384;
const FRAME_BYTES = BLOB_BYTES - 1 - 32 - 12 - 16;
const INFO = new TextEncoder().encode('umbra.box.seal.v1\0');

interface SealedFor {
  seal(text: string): Promise<Uint8Array>;
  open(blob: Uint8Array): Promise<string>;
}

/** Mints the recipient's key pair in this tab. Rejects where the browser has no
 *  X25519 or the page is not served securely. */
export async function mintRecipient(): Promise<SealedFor> {
  const { subtle } = crypto;
  const own = await subtle.generateKey('X25519', false, ['deriveBits']) as CryptoKeyPair;
  const sealPub = new Uint8Array(await subtle.exportKey('raw', own.publicKey));

  async function keyFor(priv: CryptoKey, pub: CryptoKey, ephPub: Uint8Array) {
    const shared = await subtle.deriveBits({ name: 'X25519', public: pub }, priv, 256);
    const ikm = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
    const info = new Uint8Array([...INFO, ...ephPub, ...sealPub]);
    return subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info },
      ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
    );
  }

  return {
    async seal(text) {
      const body = new TextEncoder().encode(text);
      const frame = new Uint8Array(FRAME_BYTES);
      new DataView(frame.buffer).setUint32(0, body.length);
      frame.set(body, 4);
      const eph = await subtle.generateKey('X25519', false, ['deriveBits']) as CryptoKeyPair;
      const ephPub = new Uint8Array(await subtle.exportKey('raw', eph.publicKey));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await keyFor(eph.privateKey, own.publicKey, ephPub);
      const sealed = await subtle.encrypt({ name: 'AES-GCM', iv }, key, frame);
      const blob = new Uint8Array(BLOB_BYTES);
      blob[0] = 1;
      blob.set(ephPub, 1);
      blob.set(iv, 33);
      blob.set(new Uint8Array(sealed), 45);
      return blob;
    },
    async open(blob) {
      const ephPub = blob.slice(1, 33);
      const key = await keyFor(own.privateKey, await subtle.importKey('raw', ephPub, 'X25519', false, []), ephPub);
      const frame = await subtle.decrypt({ name: 'AES-GCM', iv: blob.slice(33, 45) }, key, blob.slice(45));
      return new TextDecoder().decode(new Uint8Array(frame, 4, new DataView(frame).getUint32(0)));
    },
  };
}
