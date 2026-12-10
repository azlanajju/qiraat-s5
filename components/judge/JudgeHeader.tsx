"use client";

import Image from "next/image";
import { Bell, Search, Settings, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export default function JudgeHeader() {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch("/api/judge/auth/logout", { method: "POST" });
      router.push("/judge/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-gray-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="flex h-16 items-center justify-between pl-16 pr-4 sm:pr-6 lg:pl-6">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <Image 
            src="/images/s5/trust-logo.webp" 
            alt="Dr. Abdul Shakeel Charitable Trust" 
            width={40} 
            height={40} 
            className="object-contain w-8 h-8 sm:w-10 sm:h-10" 
            priority 
          />
          <div className="flex flex-col">
            <span className="text-lg font-bold text-gray-900 tracking-tight">Qira&apos;at <span className="text-[#7A1020]">Season 5</span></span>
            <span className="text-xs text-[#7A1020] font-semibold" dir="rtl" style={{ fontFamily: "serif" }}>
              القراءة
            </span>
          </div>
        </div>

        {/* Right side actions */}
        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
              className="h-9 w-64 rounded-lg border border-gray-200 bg-gray-50 pl-10 pr-4 text-sm focus:border-[#7A1020] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7A1020]/20"
            />
          </div>

          {/* Notifications */}
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="h-5 w-5 text-gray-600" />
            <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500"></span>
          </Button>

          {/* Settings */}
          <Button variant="ghost" size="icon">
            <Settings className="h-5 w-5 text-gray-600" />
          </Button>

          {/* Logout */}
          <Button variant="ghost" size="icon" onClick={handleLogout}>
            <LogOut className="h-5 w-5 text-gray-600" />
          </Button>
        </div>
      </div>
    </header>
  );
}

