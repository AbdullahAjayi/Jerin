import { BrandHeader } from '@/components/brand-header';

export default function Loading() {
  return (
    <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6 sm:py-10 animate-pulse">
      <BrandHeader />

      <div className="flex justify-between items-center mb-6">
        <div className="w-24 h-6 bg-[#EDE7DC] rounded-md" />
        <div className="w-28 h-6 bg-[#EDE7DC] rounded-full" />
      </div>

      <div className="space-y-3 pb-4 border-b border-[#E6E1D6]">
        <div className="w-28 h-6 bg-[#EDE7DC] rounded-[5px]" />
        <div className="w-3/4 h-8 bg-[#EDE7DC] rounded-lg" />
        <div className="w-1/2 h-4 bg-[#EDE7DC] rounded" />
      </div>

      <div className="my-6 bg-white border border-[#E6E1D6] rounded-lg h-11" />

      <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 space-y-3">
        <div className="w-32 h-4 bg-[#EDE7DC] rounded" />
        <div className="h-10 bg-[#FBF9F5] rounded" />
        <div className="h-10 bg-[#FBF9F5] rounded" />
      </div>
    </main>
  );
}
