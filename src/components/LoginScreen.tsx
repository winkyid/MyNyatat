'use client';

import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Wifi,
} from 'lucide-react';

const LAST_EMAIL_KEY = 'mynyatat_last_login_email_v1';

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  message?: string | null;
}

export default function LoginScreen({ onLogin, message }: LoginScreenProps) {
  const [email, setEmail] = useState('winky@app.wo');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_EMAIL_KEY);
      if (saved) setEmail(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onLogin(email.trim(), password);
      try {
        window.localStorage.setItem(LAST_EMAIL_KEY, email.trim());
      } catch {
        // ignore storage errors
      }
      setPassword('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login gagal.';
      setError(
        msg.toLowerCase().includes('invalid credentials')
          ? 'Email atau password salah.'
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-950 px-4 py-10">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.14),transparent_60%)]" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-2xl shadow-sky-500/30">
            <Wifi className="h-7 w-7" />
          </div>
          <h1 className="mt-3 text-xl font-extrabold tracking-tight text-white">
            MyNyatat FTTH
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Work Order Teknisi Wi-Fi
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-white/10 bg-white p-5 shadow-2xl shadow-black/30 sm:p-6"
        >
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-100">
              <LockKeyhole className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Masuk untuk melanjutkan</h2>
              <p className="text-[11px] text-slate-500">
                Data WO hanya bisa dibuka setelah login.
              </p>
            </div>
          </div>

          {message && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-slate-700">
                Email Appwrite
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 pr-12 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-relaxed text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 text-sm font-bold text-white shadow-lg shadow-sky-600/20 transition hover:from-sky-700 hover:to-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            {submitting ? 'Memeriksa akun...' : 'Masuk'}
          </button>

          <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-400">
            Gunakan akun Appwrite yang punya akses ke collection <code className="rounded bg-slate-100 px-1">wo_records</code>.
          </p>
        </form>

        <p className="mt-4 text-center text-[11px] text-slate-500">
          Sesi login tersimpan aman di browser ini.
        </p>
      </div>
    </div>
  );
}
