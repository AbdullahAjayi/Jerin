import { BrandHeader } from '@/components/brand-header';
import { CreateListForm } from '@/components/create-list-form';
import { RecentLists } from '@/components/recent-lists';

export default function HomePage() {
  return (
    <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6 sm:py-10 flex flex-col justify-between">
      <div>
        <BrandHeader />

        <div className="mb-5 space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-[#191716] leading-tight">
            One link for the group chat.
          </h1>
          <p className="text-sm text-[#635F5A] leading-relaxed">
            Stop copy-pasting broken lists in WhatsApp. Pick what you need, share one link, and let everyone update it in one place — no accounts required.
          </p>
        </div>

        <CreateListForm />

        <RecentLists />
      </div>

      <footer className="mt-12 pt-6 border-t border-[#E6E1D6] flex items-center justify-between text-xs text-[#969188]">
        <span>Jerin · Group-chat lists</span>
        <span className="font-mono">No login needed</span>
      </footer>
    </main>
  );
}
