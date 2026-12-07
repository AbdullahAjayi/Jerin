import Link from 'next/link';

export function BrandHeader() {
  return (
    <header className="flex items-center justify-between py-4 border-b border-[#E6E1D6] mb-6">
      <Link href="/" className="flex items-center gap-2.5 group">
        <div className="w-8 h-8 rounded-md bg-[#C83E23] flex items-center justify-center text-white font-mono font-bold text-base shadow-sm group-hover:bg-[#B0341B] transition-colors">
          J
        </div>
        <span className="text-xl font-bold tracking-tight text-[#191716] leading-none">
          Jerin
        </span>
      </Link>

      <Link
        href="/"
        className="text-xs font-medium text-[#635F5A] hover:text-[#C83E23] transition-colors py-1 px-2.5 rounded-md hover:bg-[#F4F0E8]"
      >
        + New list
      </Link>
    </header>
  );
}
