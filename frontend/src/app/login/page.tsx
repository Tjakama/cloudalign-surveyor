'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');


  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    
    if (res.ok && data.success) {
      // Save the user profile so the dashboard can read it!
      if (data.user) {
        localStorage.setItem('currentUser', JSON.stringify(data.user));
      }
      
      // Route accordingly
      if (data.redirectTo) {
        window.location.href = data.redirectTo;
      } else if (data.user?.role === 'TECH_LEAD') {
        window.location.href = '/tech-lead/dashboard';
      } else if (data.user?.role === 'ADMIN') {
        window.location.href = '/admin/users';
      } else {
        window.location.href = '/engineer/dashboard';
      }
    } else {
      setError(data.error || 'Invalid credentials');
    }
  };

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-white px-4 py-6 text-slate-900 sm:px-6">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xl sm:p-8">
        
        {/* Logo & Header */}
        <div className="text-center space-y-3">
          <div className="relative w-20 h-20 mx-auto">
            <Image
              src="/images/log.png"
              alt="Cloudalign Logo"
              fill
              className="object-contain"
              priority
            />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">CloudAlign Surveyor</h1>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-3 rounded-xl text-center">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              placeholder="e.g. techlead@cloudalign.co.za"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-white placeholder-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-white placeholder-slate-600"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all"
          >
            Login →
          </button>
        </form>

      </div>
    </main>
  );
}
