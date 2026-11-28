'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  Building,
  User,
  Mail,
  Briefcase,
  ShieldAlert,
} from 'lucide-react';
import { UserProfile } from '@/types';

export default function PendingApprovalPage() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isManualChecking, setIsManualChecking] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const redirectedRef = useRef(false);

  const checkStatus = useCallback(async (isManual = true) => {
    if (redirectedRef.current) return;
    if (isManual) {
      setIsManualChecking(true);
      setStatusMessage(null);
    }

    try {
      const res = await fetch(`/api/auth/me?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });

      if (res.status === 401) {
        window.location.replace('/login');
        return;
      }

      const data = await res.json();
      if (data && data.user) {
        setCurrentUser(data.user);
        if (data.user.is_active && !data.pending) {
          redirectedRef.current = true;
          setIsApproved(true);
          setStatusMessage('Your account has been approved! Entering Policy Assistant...');
          window.location.replace('/chat');
          return;
        }
      }

      if (isManual) {
        setStatusMessage('Your registration is still awaiting Administrator approval. Auto-syncing every 4 seconds...');
      }
    } catch {
      if (isManual) {
        setStatusMessage('Unable to reach server. Please try again in a moment.');
      }
    } finally {
      if (isManual) {
        setIsManualChecking(false);
      }
    }
  }, []);

  // Check immediately on mount/refresh + auto-sync every 4 seconds
  useEffect(() => {
    checkStatus(false);
    const interval = setInterval(() => {
      checkStatus(false);
    }, 4000);
    return () => clearInterval(interval);
  }, [checkStatus]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.replace('/login');
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-amber-50/20 flex flex-col justify-center items-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-lg space-y-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-blue-900/5 p-8 text-center space-y-6">
          <div className="flex justify-center mb-2">
            <Image
              src="/logo.png"
              alt="The Akshaya Patra Foundation"
              width={860}
              height={360}
              priority
              className="h-16 w-auto object-contain"
            />
          </div>

          <div className="space-y-2">
            {isApproved ? (
              <div className="inline-flex items-center space-x-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Approved! Redirecting...</span>
              </div>
            ) : (
              <div className="inline-flex items-center space-x-2 rounded-full bg-amber-50 border border-amber-200/80 px-3.5 py-1 text-xs font-semibold text-amber-800">
                <Clock className="h-3.5 w-3.5 animate-pulse text-amber-600" />
                <span>Pending Administrator Approval</span>
              </div>
            )}
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {isApproved ? 'Access Granted' : 'Account Registration Under Review'}
            </h1>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Welcome to the <strong>TAPF Corporate Policy Assistant</strong>. Once the administrator approves your request, this page will automatically open the policy chatbot.
            </p>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/70 text-left space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Access Activation Progress
            </p>
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-slate-800">1. Registration Details Submitted</p>
                  <p className="text-[11px] text-slate-500">Corporate credentials verified</p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full ${
                    isApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700 animate-pulse'
                  }`}
                >
                  {isApproved ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                </div>
                <div className="flex-1 text-xs">
                  <p className={`font-semibold ${isApproved ? 'text-emerald-900' : 'text-amber-900'}`}>
                    2. Administrator Review
                  </p>
                  <p className={`text-[11px] ${isApproved ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {isApproved ? 'Approved by Administrator' : 'Auto-syncing every 4 seconds...'}
                  </p>
                </div>
              </div>

              <div className={`flex items-center space-x-3 ${isApproved ? '' : 'opacity-50'}`}>
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full ${
                    isApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {isApproved ? <CheckCircle2 className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
                </div>
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-slate-700">3. Policy Chatbot Access</p>
                  <p className="text-[11px] text-slate-400">Instant access to approved manuals</p>
                </div>
              </div>
            </div>
          </div>

          {currentUser && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left text-xs space-y-2">
              <div className="flex items-center space-x-2 text-slate-700">
                <User className="h-3.5 w-3.5 text-blue-600 flex-shrink-0" />
                <span className="font-semibold">{currentUser.full_name}</span>
              </div>
              <div className="flex items-center space-x-2 text-slate-500">
                <Mail className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                <span>{currentUser.email}</span>
              </div>
              <div className="flex items-center space-x-2 text-slate-500">
                <Building className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                <span>{currentUser.department_name || 'Staff Department'}</span>
                <span className="text-slate-300">•</span>
                <Briefcase className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                <span>{currentUser.job_title || 'Employee'}</span>
              </div>
            </div>
          )}

          {statusMessage && (
            <div
              className={`rounded-xl border p-3 text-xs flex items-start space-x-2 text-left ${
                isApproved
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-blue-50 border-blue-200 text-blue-900'
              }`}
            >
              <AlertCircle
                className={`h-4 w-4 flex-shrink-0 mt-0.5 ${isApproved ? 'text-emerald-600' : 'text-blue-600'}`}
              />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="space-y-2 pt-2">
            <button
              onClick={() => checkStatus(true)}
              disabled={isManualChecking || isApproved}
              className="w-full flex items-center justify-center space-x-2 rounded-xl bg-[#003b7a] hover:bg-[#002d5e] text-white px-4 py-3 text-xs font-semibold shadow-md shadow-blue-900/15 transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${isManualChecking ? 'animate-spin' : ''}`} />
              <span>{isManualChecking ? 'Checking Approval Status...' : 'Check Approval Status'}</span>
            </button>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center space-x-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 px-4 py-2.5 text-xs font-semibold transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out & Return Later</span>
            </button>
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-400">
          The Akshaya Patra Foundation • Internal Knowledge Governance System
        </p>
      </div>
    </div>
  );
}
