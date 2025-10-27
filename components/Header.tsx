import Link from "next/link";
import Image from "next/image";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-gray-200/60 bg-white/70 backdrop-blur-xl supports-[backdrop-filter]:bg-[#FDFDF8]/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/Add-Circle-Bold--Streamline-Freehand.svg" alt="OpenScope Logo" width={40} height={40} className="h-10 w-10" />
            <span className="text-xl font-bold text-gray-900">OpenScope</span>
          </Link>

          <nav className="hidden gap-8 md:flex">
            <Link href="/" className="text-sm font-medium text-gray-600 transition-colors hover:text-gray-900">Home</Link>
            <Link href="/providers" className="text-sm font-medium text-gray-600 transition-colors hover:text-gray-900">Providers</Link>
            <Link href="/#explore" className="text-sm font-medium text-gray-600 transition-colors hover:text-gray-900">Explore Plans</Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/#get-started"
              className="inline-flex items-center rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition-all hover:shadow-md hover:shadow-blue-600/30"
            >
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}


