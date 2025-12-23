import Link from "next/link";
import Image from "next/image";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-gray-200/60 bg-white/70 backdrop-blur-xl supports-[backdrop-filter]:bg-[#FDFDF8]/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-6">
          <Link href="/" className="flex items-center gap-3 justify-self-start">
            <Image src="/Add-Circle-Bold--Streamline-Freehand.svg" alt="OpenScope Health Logo" width={40} height={40} className="h-10 w-10" />
            <span className="text-xl font-bold tracking-tight text-gray-900">OpenScope Health</span>
          </Link>

          <nav className="hidden justify-center gap-8 md:flex">
            <Link href="/" className="text-sm font-semibold text-gray-600 transition-colors hover:text-gray-900">Home</Link>
            <Link href="/ask" className="text-sm font-semibold text-gray-600 transition-colors hover:text-gray-900">Ask Assistant</Link>
            <Link href="/providers" className="text-sm font-semibold text-gray-600 transition-colors hover:text-gray-900">Providers</Link>
          </nav>

          <div className="flex items-center gap-3 justify-self-end">
            <Link
              href="/ask"
              className="inline-flex items-center rounded-lg bg-gradient-to-br from-blue-400 to-blue-500 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-400/20 transition-all hover:shadow-lg hover:shadow-blue-400/30"
            >
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}


