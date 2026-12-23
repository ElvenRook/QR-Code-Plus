/**
 * Client-side slug candidate generator. Produces six URL-safe characters that
 * match SLUG_PATTERN, so the live preview before saving matches the created
 * dynamic QR code. Collisions are resolved by the server (fresh random slug).
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
export const SLUG_LENGTH = 6;

export function createSlugCandidate(length = SLUG_LENGTH): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  let slug = "";
  for (let index = 0; index < length; index += 1) {
    slug += ALPHABET[bytes[index] % ALPHABET.length];
  }
  return slug;
}
