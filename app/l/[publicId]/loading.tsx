import { BrandHeader } from '@/components/brand-header';

export default function Loading() {
  return (
    <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6 sm:py-10 animate-pulse">
      <BrandHeader />

      {/* Header skeleton */}
      <div className="space-y-3 pb-4 border-b border-[#E6E1D6]">
        <div className="w-28 h-6 bg-[#EDE7DC] rounded-[5px]" />
        <div className="w-3/4 h-8 bg-[#EDE7DC] rounded-lg" />
        <div className="w-1/2 h-4 bg-[#EDE7DC] rounded" />
      </div>

      {/* Join input skeleton */}
      <div className="my-6 bg-white border border-[#E6E1D6] rounded-2xl p-4 h-24 flex items-center gap-2">
        <div className="flex-1 h-12 bg-[#F4F0E8] rounded-lg" />
        <div className="w-28 h-12 bg-[#EDE7DC] rounded-lg" />
      </div>

      {/* Ledger skeleton rows */}
      <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 space-y-3">
        <div className="w-32 h-4 bg-[#EDE7DC] rounded" />
        <div className="h-10 bg-[#FBF9F5] rounded" />
        <div className="h-10 bg-[#FBF9F5] rounded" />
        <div className="h-10 bg-[#FBF9F5] rounded" />
      </div>
    </main>
  );
}
