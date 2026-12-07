import { headers } from 'next/headers';

/** Best-effort client IP for rate limiting (first hop of x-forwarded-for). */
export async function getClientIp(): Promise<string> {
  const headerStore = await headers();
  const forwardedFor = headerStore.get('x-forwarded-for');
  return forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
}
