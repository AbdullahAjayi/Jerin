'use client';

import { useState } from 'react';
import { PenLine } from 'lucide-react';
import { FeatureSuggestionModal } from './feature-suggestion-modal';

export function AppFooter() {
  const [showSuggestionModal, setShowSuggestionModal] = useState(false);

  return (
    <>
      <footer className="mt-12 pt-5 border-t border-[#E6E1D6] flex items-center justify-between gap-3 text-xs text-[#969188]">
        <span>Jerin · Group-chat lists</span>

        <button
          type="button"
          onClick={() => setShowSuggestionModal(true)}
          className="min-h-[44px] -my-2 px-2.5 rounded-md inline-flex items-center gap-1.5 font-medium text-[#635F5A] hover:text-[#C83E23] hover:bg-[#F4F0E8] transition-colors cursor-pointer"
        >
          <PenLine className="w-3.5 h-3.5 shrink-0" />
          <span>Suggest a feature</span>
        </button>
      </footer>

      {showSuggestionModal && (
        <FeatureSuggestionModal onClose={() => setShowSuggestionModal(false)} />
      )}
    </>
  );
}
