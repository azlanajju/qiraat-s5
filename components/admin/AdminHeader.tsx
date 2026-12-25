"use client";

import Image from "next/image";
import { clearLikes, loadLikes, useLikes } from "@/components/admin/useLikes";
import { Heart, Search, Settings, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function AdminHeader() {
  const router = useRouter();
  const likeCount = useLikes().mine.size;

  useEffect(() => {
    loadLikes();
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      clearLikes();
      router.push("/admin/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-gray-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="flex h-16 items-center justify-between pl-16 pr-3 sm:pr-6 lg:pl-6">
        {/* Logo */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Image 
            src="/images/s5/trust-logo.webp" 
            alt="Dr. Abdul Shakeel Charitable Trust" 
            width={40} 
            height={40} 
            className="object-contain w-8 h-8 sm:w-10 sm:h-10" 
            priority 
          />
          <div className="flex flex-col">
            <span className="text-sm sm:text-lg font-bold text-gray-900 tracking-tight">Qira&apos;at <span className="text-[#7A1020]">Season 5</span></span>
            <span className="text-[10px] sm:text-xs text-[#7A1020] font-semibold" dir="rtl" style={{ fontFamily: "serif" }}>
              القراءة
            </span>
          </div>
        </div>

        {/* Right side actions */}
        <div className="flex items-center gap-1 sm:gap-2 md:gap-4">
          {/* Search */}
          <div className="relative hidden lg:block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
              className="h-9 w-64 rounded-lg border border-gray-200 bg-gray-50 pl-10 pr-4 text-sm focus:border-[#7A1020] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7A1020]/20"
            />
          </div>

          {/* My liked videos */}
          <Button asChild variant="ghost" size="icon" className="relative h-8 w-8 sm:h-10 sm:w-10">
            <Link href="/admin/liked" title="My liked videos" aria-label={`My liked videos (${likeCount})`}>
              <Heart className="h-4 w-4 sm:h-5 sm:w-5 text-gray-600" />
              {likeCount > 0 && (
                <span className="absolute -right-1 -top-1 sm:right-0 sm:top-0 min-w-4 h-4 px-1 rounded-full bg-red-600 text-[10px] leading-4 font-semibold text-white text-center">
                  {likeCount > 99 ? "99+" : likeCount}
                </span>
              )}
            </Link>
          </Button>

          {/* Settings - Hidden on mobile */}
          <Button variant="ghost" size="icon" className="hidden sm:flex h-8 w-8 sm:h-10 sm:w-10">
            <Settings className="h-4 w-4 sm:h-5 sm:w-5 text-gray-600" />
          </Button>

          {/* Logout */}
          <Button variant="ghost" size="icon" onClick={handleLogout} className="h-8 w-8 sm:h-10 sm:w-10" title="Logout">
            <LogOut className="h-4 w-4 sm:h-5 sm:w-5 text-gray-600" />
          </Button>
        </div>
      </div>
    </header>
  );
}

