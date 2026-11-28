'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  User,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from 'lucide-react';

const DEFAULT_DEPARTMENTS = [
  { id: 'd1000000-0000-0000-0000-000000000001', name: 'Human Resources' },
  { id: 'd1000000-0000-0000-0000-000000000002', name: 'Information Technology' },
  { id: 'd1000000-0000-0000-0000-000000000003', name: 'Finance & Accounting' },
  { id: 'd1000000-0000-0000-0000-000000000004', name: 'Legal & Compliance' },
  { id: 'd1000000-0000-0000-0000-000000000005', name: 'Operations & Administration' },
];

export default function LoginPage() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [departments, setDepartments] = useState(DEFAULT_DEPARTMENTS);

  // Sign In fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [departmentId, setDepartmentId] = useState('d1000000-0000-0000-0000-000000000001');
  const [jobTitle, setJobTitle] = useState('');

  React.useEffect(() => {
    fetch('/api/policies')
      .then(r => r.json())
      .then(d => {
        if (d.departments && d.departments.length > 0) {
          setDepartments(d.departments);
          setDepartmentId(d.departments[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setError(null);
    setSuccessMsg(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      if (data.redirect) {
        router.push(data.redirect);
      } else if (data.pending) {
        router.push('/pending-approval');
      } else {
        router.push('/chat');
      }
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !fullName) return;

    setError(null);
    setSuccessMsg(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          department_id: departmentId,
          job_title: jobTitle.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      setSuccessMsg(data.message || 'Account registered successfully!');
      setTimeout(() => {
        router.push(data.redirect || (data.pending ? '/pending-approval' : '/chat'));
        router.refresh();
      }, 1000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-amber-50/20 flex flex-col justify-center items-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-md space-y-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Brand Header with Akshaya Patra Logo */}
        <div className="text-center space-y-3">
          <div className="flex justify-center mb-1">
            <Image
              src="/logo.png"
              alt="The Akshaya Patra Foundation"
              width={860}
              height={360}
              priority
              className="h-16 w-auto object-contain"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Policy Bot</h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              The Akshaya Patra Foundation
            </p>
          </div>
        </div>

        {/* Auth Card */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-blue-900/5 p-6 sm:p-8 space-y-5">
          {/* Mode Switcher Tabs */}
          <div className="flex rounded-2xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2.5 rounded-xl transition cursor-pointer ${
                authMode === 'signin'
                  ? 'bg-white text-blue-900 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2.5 rounded-xl transition cursor-pointer ${
                authMode === 'register'
                  ? 'bg-white text-blue-900 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Register (TAPF Staff)
            </button>
          </div>

          {/* Feedback Alerts */}
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-start space-x-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* FORM: Sign In */}
          {authMode === 'signin' ? (
            <form onSubmit={handleSignIn} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">Work Email</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="name@akshayapatra.org"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !email || !password}
                className="w-full flex items-center justify-center space-x-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2.5 text-xs font-semibold disabled:opacity-50 transition shadow-sm shadow-blue-700/20 cursor-pointer mt-2"
              >
                <span>{isLoading ? 'Verifying Credentials...' : 'Sign In to Assistant'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            /* FORM: Register with Admin Approval Note */
            <form onSubmit={handleRegister} className="space-y-3.5 text-xs">
              {/* Approval Notice */}
              <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 p-3 text-[11px] text-amber-900 flex items-start space-x-2">
                <Clock className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p>
                  <strong>Admin Approval Workflow:</strong> New employee registrations require administrator authorization before access to company policy manuals is granted.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">Work Email</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="rahul.sharma@akshayapatra.org"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 block">Department</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-3 h-3.5 w-3.5 text-slate-400" />
                    <select
                      value={departmentId}
                      onChange={e => setDepartmentId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-8 pr-2 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                    >
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 block">Job Title</label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-3 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={jobTitle}
                      onChange={e => setJobTitle(e.target.value)}
                      placeholder="e.g. Operations Lead"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-8 pr-2.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">Password (min 8 characters)</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={8}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !email || !password || !fullName}
                className="w-full flex items-center justify-center space-x-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2.5 text-xs font-semibold disabled:opacity-50 transition shadow-sm shadow-blue-700/20 cursor-pointer mt-2"
              >
                <span>{isLoading ? 'Submitting Registration...' : 'Submit Registration for Approval'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* Institutional Security Badge */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-center space-x-2 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-700" />
            <span>Authorized TAPF Employees & Personnel Only</span>
          </div>
        </div>

        {/* Security Notice */}
        <p className="text-center text-[11px] text-slate-400">
          The Akshaya Patra Foundation • All policy documents are confidential and protected.
        </p>
      </div>
    </div>
  );
}
