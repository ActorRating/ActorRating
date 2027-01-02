"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";

export function RatePageLayout({
  children,
  onBack,
}: {
  children: React.ReactNode;
  onBack?: () => void;
}) {
  const router = useRouter();

  return (
    <div className="ar-site ar-rate min-h-screen">
      <Link href="/" className="ar-wordmark" aria-label="ActorRating home">
        <Image src="/logo_navbar.png" width={56} height={56} alt="" />
        ActorRating
      </Link>
      {/* Back Button - Fixed at top left, icon-only on mobile, works like browser back */}
      <button
        onClick={() => (onBack ? onBack() : router.back())}
        className="fixed top-3 left-3 sm:top-4 sm:left-4 z-[100] flex items-center justify-center gap-2 px-3 py-3 sm:px-4 sm:py-2 rounded-full bg-[#141414] hover:bg-[#1a1a1a] transition-colors duration-200 w-10 h-10 sm:w-auto sm:h-auto sm:min-h-[48px] touch-manipulation group border border-white/[0.08]"
        aria-label="Go back"
      >
        <ArrowLeft className="w-5 h-5 sm:w-4 sm:h-4 text-[#FFD700] group-hover:text-[#FFE55C] transition-colors duration-200 flex-shrink-0" />
        <span className="hidden sm:inline text-sm font-medium text-white">
          Back
        </span>
      </button>

      {/* Main Content */}
      <div>{children}</div>
    </div>
  );
}
