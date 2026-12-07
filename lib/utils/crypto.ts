import crypto from 'node:crypto';

// Character sets excluding ambiguous glyphs: 0/O, 1/I, L
const PUBLIC_ID_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
const ACCESS_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

const RESERVED_IDS = new Set([
  'admin',
  'about',
  'manage',
  'health',
  'terms',
  'privacy',
  'login',
  'signup',
  'robots',
  'sitemap',
]);

/**
 * Generate a random, non-guessable short public ID (default: 5 chars).
 */
export function generatePublicId(length = 5): string {
  let result = '';
  do {
    const bytes = crypto.randomBytes(length);
    result = '';
    for (let i = 0; i < length; i++) {
      result += PUBLIC_ID_ALPHABET[bytes[i] % PUBLIC_ID_ALPHABET.length];
    }
  } while (RESERVED_IDS.has(result));
  return result;
}

/**
 * Generate a compact, high-entropy management token (16 URL-safe chars from 12 random bytes = 96 bits).
 */
export function generateManagementToken(): string {
  return crypto.randomBytes(12).toString('base64url');
}

/**
 * Generate a short, readable participant access code (4-6 uppercase chars).
 */
export function generateAccessCode(length = 5): string {
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += ACCESS_CODE_ALPHABET[bytes[i] % ACCESS_CODE_ALPHABET.length];
  }
  return result;
}

/**
 * Hash a token with SHA-256 for secure storage and comparison.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
}

/**
 * Normalize an attendee's name: trimmed, lowercased, and collapsed internal whitespace.
 */
export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Constant-time string equality check to protect against timing attacks.
 */
export function secureCompare(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) {
      return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
