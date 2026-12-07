'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useEffect, useState, type FormEvent } from 'react';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [microsoftSignIn, setMicrosoftSignIn] = useState(false);
  const [testAdminEmail, setTestAdminEmail] = useState('');
  const [testPassword, setTestPassword] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/auth/login', { signal: controller.signal })
      .then((response) => response.json())
      .then((result) => {
        if (!controller.signal.aborted) {
          setMicrosoftSignIn(result.microsoftSignIn === true);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('verified') && !params.has('error')) return;
    if (params.has('error')) {
      void Promise.resolve().then(() => setError('Microsoft sign-in could not be completed. Try again or contact your administrator.'));
      return;
    }

    const controller = new AbortController();
    void Promise.resolve().then(async () => {
      if (controller.signal.aborted) return;
      setPending(true);
      try {
        const response = await fetch('/api/auth/login', { method: 'POST', signal: controller.signal });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || 'Could not complete sign-in.');
        localStorage.setItem('currentUser', JSON.stringify(result.user));
        router.replace(result.redirectTo);
      } catch (signInError) {
        if (!controller.signal.aborted) setError(signInError instanceof Error ? signInError.message : 'Could not complete sign-in.');
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    });
    return () => controller.abort();
  }, [router]);

  const startSignIn = async () => {
    setError('');
    setPending(true);
    try {
      await signIn('microsoft-entra-id', { redirectTo: '/login?verified=1' });
    } catch {
      setError('Could not start Microsoft sign-in. Please try again.');
      setPending(false);
    }
  };

  const startTestSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || !testAdminEmail) return;
    setError('');
    setPending(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testAdminEmail, password: testPassword }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not complete sign-in.');
      localStorage.setItem('currentUser', JSON.stringify(result.user));
      router.replace(result.redirectTo);
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Could not complete sign-in.');
    } finally {
      setTestPassword('');
      setPending(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-white px-4 py-6 text-slate-900">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="space-y-3 text-center">
          <div className="relative mx-auto size-20">
            <Image src="/images/log.png" alt="" fill sizes="80px" className="object-contain" priority />
          </div>
          <h1 className="text-2xl font-extrabold">cloudalign Surveyor</h1>
        </div>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <form onSubmit={startTestSignIn} className="space-y-4">
          <label className="block space-y-1 text-sm font-semibold">
            <span>Email</span>
            <input type="email" name="email" autoComplete="username" value={testAdminEmail} onChange={(event) => setTestAdminEmail(event.target.value)} placeholder="admin@cloudalign.co.za" required className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" />
          </label>
          <label className="block space-y-1 text-sm font-semibold">
            <span>Password</span>
            <input type="password" name="password" autoComplete="current-password" value={testPassword} onChange={(event) => setTestPassword(event.target.value)} required className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" />
          </label>
          <button type="submit" disabled={pending} className="min-h-11 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60">
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        {microsoftSignIn && (
          <button type="button" onClick={() => void startSignIn()} disabled={pending} className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            Sign in with Microsoft
          </button>
        )}
      </div>
    </main>
  );
}
