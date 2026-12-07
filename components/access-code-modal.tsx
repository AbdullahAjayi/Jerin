'use client';

import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Lock } from 'lucide-react';
import { verifyAccessCode } from '@/lib/actions/verify-code';

interface AccessCodeModalProps {
  publicId: string;
  listTitle: string;
  onSuccess: () => void;
}

export function AccessCodeModal({
  publicId,
  listTitle,
  onSuccess,
}: AccessCodeModalProps) {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setError('Please enter the access code.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await verifyAccessCode(publicId, cleanCode);
      if (res.success) {
        onSuccess();
      } else {
        setError(res.error || 'Incorrect code.');
      }
    } catch {
      setError('Failed to verify code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#191716]/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#E6E1D6] rounded-2xl p-6 w-full max-w-sm shadow-xl space-y-4">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#FDF1EE] text-[#C83E23] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#191716]">Protected List</h2>
          <p className="text-xs text-[#635F5A]">
            Enter the organizer&apos;s access code to join &quot;{listTitle}&quot;.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              if (error) setError(null);
            }}
            placeholder="ACCESS CODE"
            maxLength={10}
            error={error || undefined}
            autoFocus
            className="text-center font-mono text-lg tracking-widest uppercase h-12 font-bold"
          />

          <Button
            type="submit"
            variant="primary"
            isLoading={isLoading}
            loadingText="Unlocking..."
            className="w-full h-11"
          >
            Unlock List
          </Button>
        </form>
      </div>
    </div>
  );
}
