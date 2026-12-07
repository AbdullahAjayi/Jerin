'use client';

import { useState } from 'react';
import { Button } from './ui/button';
import { Check, Copy, Share2 } from 'lucide-react';
import { formatListForWhatsApp, getWhatsAppShareUrl } from '@/lib/lists/logic';
import { ListConfig, ListKind, PublicListEntry } from '@/lib/types';

interface ShareActionsProps {
  title: string;
  description?: string | null;
  entries: PublicListEntry[];
  publicId: string;
  kind?: ListKind;
  config?: ListConfig;
  maxEntries?: number | null;
}

export function ShareActions({
  title,
  description,
  entries,
  publicId,
  kind = 'signup',
  config = {},
  maxEntries = null,
}: ShareActionsProps) {
  const [copiedType, setCopiedType] = useState<'link' | 'list' | null>(null);
  const [fallbackText, setFallbackText] = useState<string | null>(null);

  const getPublicUrl = () => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/l/${publicId}`;
    }
    return `/l/${publicId}`;
  };

  const formattedText = formatListForWhatsApp({
    title,
    description,
    entries,
    publicUrl: getPublicUrl(),
    kind,
    config,
    maxEntries,
  });

  const handleCopyLink = async () => {
    const url = getPublicUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedType('link');
      setFallbackText(null);
      setTimeout(() => setCopiedType(null), 2500);
    } catch {
      setFallbackText(url);
    }
  };

  const handleCopyFormattedList = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopiedType('list');
      setFallbackText(null);
      setTimeout(() => setCopiedType(null), 2500);
    } catch {
      setFallbackText(formattedText);
    }
  };

  const handleWhatsAppShare = () => {
    const url = getWhatsAppShareUrl(formattedText);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-2 pt-2">
      {copiedType && (
        <div className="bg-[#191716] text-[#FBF9F5] text-xs font-mono font-medium py-2 px-3 rounded-lg text-center shadow-md flex items-center justify-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-[#25D366]" />
          <span>
            {copiedType === 'link'
              ? 'Shareable link copied to clipboard!'
              : 'Formatted WhatsApp list copied!'}
          </span>
        </div>
      )}

      {fallbackText && (
        <textarea
          readOnly
          value={fallbackText}
          rows={4}
          onFocus={(e) => e.target.select()}
          className="w-full p-2.5 bg-[#FBF9F5] border border-[#CEC7B8] rounded-lg text-xs font-mono text-[#191716]"
        />
      )}

      <div className="space-y-2">
        <Button
          type="button"
          variant="whatsapp"
          onClick={handleWhatsAppShare}
          className="h-11 w-full text-xs font-semibold whitespace-nowrap"
        >
          <Share2 className="w-4 h-4 shrink-0" />
          <span>Share in WhatsApp</span>
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleCopyLink}
            className="h-11 w-full text-xs font-medium whitespace-nowrap"
          >
            {copiedType === 'link' ? (
              <Check className="w-4 h-4 text-[#16A34A] shrink-0" />
            ) : (
              <Copy className="w-4 h-4 text-[#635F5A] shrink-0" />
            )}
            <span>Copy Link</span>
          </Button>

          <Button
            type="button"
            variant="subtle"
            onClick={handleCopyFormattedList}
            className="h-11 w-full text-xs font-mono font-semibold whitespace-nowrap"
          >
            {copiedType === 'list' ? (
              <Check className="w-4 h-4 text-[#16A34A] shrink-0" />
            ) : (
              <Copy className="w-4 h-4 text-[#635F5A] shrink-0" />
            )}
            <span>Copy List Text</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
