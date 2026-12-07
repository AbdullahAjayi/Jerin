import Link from 'next/link';

export function BrandHeader() {
  return (
    <header className="flex items-center justify-between py-4 border-b border-[#E6E1D6] mb-6">
      <Link href="/" className="flex items-center gap-2.5 group">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="w-9 h-9 shrink-0 transition-transform duration-150 group-hover:-rotate-2"
        >
          {/* Main scroll note body */}
          <path
            d="M5.5 4H23C24.38 4 25.5 5.12 25.5 6.5V23H13V25.5C13 26.88 11.88 28 10.5 28C9.12 28 8 26.88 8 25.5V6.5C8 5.12 6.88 4 5.5 4Z"
            fill="#FFFFFF"
            stroke="#191716"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Top-left rolled curl */}
          <path
            d="M5.5 4C4.12 4 3 5.12 3 6.5V8C3 8.83 3.67 9.5 4.5 9.5H8V6.5C8 5.12 6.88 4 5.5 4Z"
            fill="#EDE7DC"
            stroke="#191716"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Bottom rolled scroll */}
          <path
            d="M10.5 28H26.5C27.88 28 29 26.88 29 25.5V24.5C29 23.67 28.33 23 27.5 23H14.5C13.67 23 13 23.67 13 24.5V25.5C13 26.88 11.88 28 10.5 28Z"
            fill="#EDE7DC"
            stroke="#191716"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Vermilion sans-serif J stamp */}
          <path
            d="M19.4 8.75V16.1C19.4 17.95 18.15 19.15 16.45 19.15C15.05 19.15 14 18.35 13.6 17.15"
            stroke="#C83E23"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-colors group-hover:stroke-[#B0341B]"
          />
        </svg>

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
