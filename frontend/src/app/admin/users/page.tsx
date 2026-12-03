'use client';

import React, { useCallback, useState, useEffect } from 'react';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('ENGINEER');
  const [loading, setLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/users');
      const data = await res.json().catch(() => ({})) as { success?: boolean; users?: AdminUser[]; error?: string };
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Unable to load users (HTTP ${res.status}).`);
      }
      setUsersError('');
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to connect to the database.';
      setUsersError(message);
      console.error('Failed to fetch users:', err);
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchUsers);
  }, [fetchUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setName('');
        setEmail('');
        fetchUsers();
      } else {
        alert(data.error || 'Failed to create user.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not connect to the server.';
      alert('Network error: ' + message);
    }
    setLoading(false);
  };

  const handleRoleChange = async (id: string, newRole: string) => {
    await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, role: newRole }),
    });
    fetchUsers();
  };

  const handleDeleteUser = async (u: AdminUser) => {
    if (!confirm(`Are you sure you want to delete ${u.name}?`)) return;

    const res = await fetch(`/api/admin/users?id=${u.id}&email=${encodeURIComponent(u.email)}`, {
      method: 'DELETE',
    });

    const data = await res.json();
    if (res.ok && data.success) {
      fetchUsers();
    } else {
      alert(data.error || 'Failed to delete user.');
    }
  };
  const handleSignOut = () => {
    // Clear all browser session data
    localStorage.clear();
    sessionStorage.clear();
    
    // Force clean navigation to root
    window.location.replace('/');
  };

  return (
    <main className="mx-auto min-h-[100dvh] w-full max-w-5xl space-y-6 bg-white p-4 text-slate-900 sm:space-y-8 sm:p-8">
      <header className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:gap-8">
        <div>
          <span className="inline-block rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-[10px] font-extrabold uppercase text-purple-700">
            CloudAlign Control Panel
          </span>
          <h1 className="mt-2 text-2xl font-black sm:text-3xl">Team &amp; Role Provisioning</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">Manage system users, field engineers, and tech leads stored directly in Supabase.</p>
        </div>
        <button
          onClick={handleSignOut}
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 sm:min-h-10 sm:text-xs"
        >
          Sign Out
        </button>
      </header>

      {/* Add User Form */}
      <form onSubmit={handleCreateUser} className="grid grid-cols-1 items-end gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
        <div className="space-y-1">
          <label htmlFor="new-user-name" className="block text-slate-700 font-bold text-sm">Full Name</label>
          <input
            id="new-user-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Letjamela Mabea"
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="new-user-email" className="block text-slate-700 font-bold text-sm">Email Address</label>
          <input
            id="new-user-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@cloudalign.co.za"
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="new-user-role" className="block text-slate-700 font-bold text-sm">System Role</label>
          <select
            id="new-user-role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="ENGINEER">ENGINEER</option>
            <option value="TECH_LEAD">TECH_LEAD</option>
            <option value="SALES">SALES</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-12 w-full rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60 sm:col-span-2 lg:col-span-1"
        >
          {loading ? 'Adding...' : '+ Add User'}
        </button>
      </form>

      {/* User cards on phones and tablets */}
      <section aria-label="Team users" className="grid gap-3 lg:hidden">
        {usersLoading ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">Loading users…</p>
        ) : usersError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center">
            <p className="text-sm text-red-800">Could not load users: {usersError}</p>
            <button type="button" onClick={fetchUsers} className="mt-3 min-h-11 rounded-lg px-3 text-sm font-bold text-blue-700">Try again</button>
          </div>
        ) : users.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">No users found. Add your first team member above.</p>
        ) : users.map((u) => (
          <article key={u.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="break-words text-base font-bold text-slate-900">{u.name}</h2>
                <p className="mt-1 break-all text-sm text-slate-600">{u.email}</p>
              </div>
              <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                u.role === 'TECH_LEAD' ? 'border-purple-200 bg-purple-50 text-purple-700' :
                u.role === 'ENGINEER' ? 'border-blue-200 bg-blue-50 text-blue-700' :
                u.role === 'ADMIN' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' :
                'border-amber-200 bg-amber-50 text-amber-700'
              }`}>{u.role.replace('_', ' ')}</span>
            </div>
            <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_auto]">
              <label className="sr-only" htmlFor={`role-${u.id}`}>Change role for {u.name}</label>
              <select
                id={`role-${u.id}`}
                value={u.role}
                onChange={(e) => handleRoleChange(u.id, e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="ENGINEER">ENGINEER</option>
                <option value="TECH_LEAD">TECH_LEAD</option>
                <option value="SALES">SALES</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <button
                type="button"
                onClick={() => handleDeleteUser(u)}
                className="min-h-11 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-700 hover:bg-red-100"
              >
                Delete user
              </button>
            </div>
          </article>
        ))}
      </section>

      {/* User table on wide screens */}
      <div className="hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 uppercase text-[10px]">
            <tr>
              <th className="p-4">Name</th>
              <th className="p-4">Email</th>
              <th className="p-4">Current Role</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {usersLoading ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-400">Loading users…</td>
              </tr>
            ) : usersError ? (
              <tr>
                <td colSpan={4} className="p-8 text-center">
                  <p className="text-red-300">Could not load users: {usersError}</p>
                  <button type="button" onClick={fetchUsers} className="mt-3 text-blue-400 hover:text-blue-300 font-bold">
                    Try again
                  </button>
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-500 italic">
                  No users found in database. Add your first team member above!
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="break-words p-4 font-bold text-slate-900">{u.name}</td>
                  <td className="break-all p-4 text-slate-600">{u.email}</td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      u.role === 'TECH_LEAD' ? 'bg-purple-500/15 text-purple-400 border border-purple-500/30' :
                      u.role === 'ENGINEER' ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30' :
                      u.role === 'ADMIN' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' :
                      'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      className="min-h-10 rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900"
                    >
                      <option value="ENGINEER">ENGINEER</option>
                      <option value="TECH_LEAD">TECH_LEAD</option>
                      <option value="SALES">SALES</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <button
                      onClick={() => handleDeleteUser(u)}
                      className="min-h-10 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition-colors hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
