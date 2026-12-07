'use server';

import { createServerAdminClient } from '@/lib/db/supabase-server';
import { hashToken, secureCompare } from '@/lib/utils/crypto';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import { cookies, headers } from 'next/headers';

export interface VerifyAccessCodeResult {
  success: boolean;
  error?: string;
}

export async function verifyAccessCode(
  publicId: string,
  enteredCode: string
): Promise<VerifyAccessCodeResult> {
  try {
    const cleanPublicId = publicId.trim();
    const cleanCode = enteredCode.trim().toUpperCase();

    // 1. Rate limiting by IP to prevent brute-force attacks: 10 attempts per 5 mins
    const headerStore = await headers();
    const forwardedFor = headerStore.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';

    const rateLimit = checkRateLimit(`verify_code:${clientIp}:${cleanPublicId}`, {
      limit: 10,
      windowMs: 5 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      return {
        success: false,
        error: 'Too many incorrect attempts. Please wait 5 minutes before trying again.',
      };
    }

    // 2. Fetch list access code
    const supabase = createServerAdminClient();
    const { data: list, error } = await supabase
      .from('lists')
      .select('access_code, status')
      .eq('public_id', cleanPublicId)
      .single();

    if (error || !list || list.status === 'DELETED') {
      return {
        success: false,
        error: 'List not found.',
      };
    }

    if (!list.access_code) {
      return { success: true };
    }

    // 3. Constant-time comparison
    const isValid = secureCompare(cleanCode, list.access_code.toUpperCase());

    if (!isValid) {
      return {
        success: false,
        error: 'Incorrect access code. Please check and try again.',
      };
    }

    // 4. Set secure session cookie
    const cookieStore = await cookies();
    const token = hashToken(`${cleanCode}:${cleanPublicId}`);
    cookieStore.set(`jerin_access_${cleanPublicId}`, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return { success: true };
  } catch (err) {
    console.error('Unexpected error in verifyAccessCode:', err);
    return {
      success: false,
      error: 'Unable to verify access code.',
    };
  }
}
