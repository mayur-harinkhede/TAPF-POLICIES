'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  MessageSquare,
  BookOpen,
  ShieldCheck,
  ChevronDown,
  LogOut,
} from 'lucide-react';
import { UserProfile } from '@/types';

interface NavbarProps {
  centerSlot?: React.ReactNode;
}

export default function Navbar({ centerSlot }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  useEffect(() => {
    fetch(`/api/auth/me?t=${Date.now()}`, { cache: 'no-store' })
      .then(r => {
        if (!r.ok) {
          setCurrentUser(null);
          return null;
        }
        return r.json();
      })
      .then(data => {
        if (data && data.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => setCurrentUser(null));
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setCurrentUser(null);
      setProfileDropdownOpen(false);
      router.push('/login');
      router.refresh();
    } catch (e) {
      console.error(e);
    }
  };

  const isAdminOrHr = currentUser?.role === 'admin' || currentUser?.role === 'hr';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-full items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Clean Official Akshaya Patra Logo + Compact Navigation */}
        <div className="flex items-center space-x-5 flex-shrink-0">
          <Link href="/chat" className="flex items-center transition hover:opacity-90">
            <Image
              src="/logo.png"
              alt="The Akshaya Patra Foundation"
              width={860}
              height={360}
              priority
              className="h-9 w-auto object-contain"
            />
          </Link>

          {currentUser && currentUser.is_active && (
            <nav className="hidden md:flex items-center space-x-1 bg-slate-100/80 p-1 rounded-xl">
              <Link
                href="/chat"
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  pathname === '/chat'
                    ? 'bg-white text-[#003b7a] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Policy Bot</span>
              </Link>

              {isAdminOrHr && (
                <Link
                  href="/policies"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    pathname === '/policies'
                      ? 'bg-white text-[#003b7a] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Policies</span>
                </Link>
              )}

              {isAdminOrHr && (
                <Link
                  href="/admin"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    pathname === '/admin'
                      ? 'bg-white text-[#003b7a] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </Link>
              )}
            </nav>
          )}
        </div>

        {/* Center: Optional Contextual Controls (e.g. Policy Scope Filters on /chat) */}
        {centerSlot && (
          <div className="hidden lg:flex flex-1 items-center justify-center min-w-0 px-2">
            {centerSlot}
          </div>
        )}

        {/* Right: User Profile Dropdown */}
        <div className="flex items-center space-x-3 flex-shrink-0">
          {currentUser ? (
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center space-x-2 rounded-full border border-slate-200 bg-white pl-1.5 pr-3 py-1 hover:bg-slate-50 transition cursor-pointer"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#003b7a] text-white text-xs font-bold">
                  {currentUser.full_name ? currentUser.full_name[0].toUpperCase() : 'U'}
                </div>
                <div className="hidden sm:block text-left text-xs">
                  <p className="font-semibold text-slate-800 leading-tight truncate max-w-[130px]">
                    {currentUser.full_name}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900">{currentUser.full_name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                    <div className="mt-1.5 flex items-center space-x-1.5">
                      <span className="inline-block rounded-md bg-blue-50 text-[#003b7a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        {currentUser.role}
                      </span>
                      {currentUser.department_name && (
                        <span className="text-[10px] text-slate-400 truncate">
                          {currentUser.department_name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Mobile Nav Shortcuts */}
                  <div className="md:hidden py-1 border-b border-slate-100 space-y-0.5">
                    <Link
                      href="/chat"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="block px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                    >
                      Policy Bot
                    </Link>
                    {isAdminOrHr && (
                      <>
                        <Link
                          href="/policies"
                          onClick={() => setProfileDropdownOpen(false)}
                          className="block px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                        >
                          Policies
                        </Link>
                        <Link
                          href="/admin"
                          onClick={() => setProfileDropdownOpen(false)}
                          className="block px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
                        >
                          Admin Governance
                        </Link>
                      </>
                    )}
                  </div>

                  <button
                    onClick={handleLogout}
                    className="w-full mt-1 flex items-center space-x-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-xl bg-[#003b7a] hover:bg-[#002d5e] px-4 py-1.5 text-xs font-semibold text-white transition"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
