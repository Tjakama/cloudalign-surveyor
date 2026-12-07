'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

const roles = [
  { value: 'ENGINEER', label: 'Engineer', badge: 'bg-blue-100 text-blue-900' },
  { value: 'TECH_LEAD', label: 'Tech lead', badge: 'bg-violet-100 text-violet-900' },
  { value: 'SALES', label: 'Sales', badge: 'bg-amber-50 text-amber-800' },
  { value: 'ADMIN', label: 'Admin', badge: 'bg-emerald-100 text-emerald-900' },
];

const controlClass = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:opacity-70 lg:min-h-12 lg:text-base';
const primaryClass = 'min-h-11 rounded-xl bg-[#123ddd] px-4 text-sm font-bold text-[#ffffff] hover:bg-[#102fac] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 sm:px-5 sm:text-base';
const avatarColors = ['bg-blue-100 text-blue-900', 'bg-emerald-100 text-emerald-900', 'bg-amber-100 text-amber-900', 'bg-rose-100 text-rose-900', 'bg-violet-100 text-violet-900'];

function RoleOptions({ currentRole }: { currentRole?: string }) {
  return (
    <>
      {currentRole && !roles.some(({ value }) => value === currentRole) && <option value={currentRole}>{currentRole}</option>}
      {roles.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
    </>
  );
}

async function requestUsers(url = '/api/admin/users', options?: RequestInit) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({})) as { success?: boolean; users?: AdminUser[]; error?: string };
  if (!response.ok || !data.success) throw new Error(data.error || 'The request failed. Please try again.');
  return data;
}

export default function AdminUsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [entraObjectId, setEntraObjectId] = useState('');
  const [role, setRole] = useState('');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
  const [drawer, setDrawer] = useState<'create' | AdminUser | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);

  const fetchUsers = useCallback(() => requestUsers()
    .then((data) => {
      setUsers(Array.isArray(data.users) ? data.users : []);
      setUsersError('');
    })
    .catch((error: unknown) => setUsersError(error instanceof Error ? error.message : 'Could not load users.'))
    .finally(() => setUsersLoading(false)), []);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const runAction = async (action: string, perform: () => Promise<void>, successMessage?: string) => {
    setPending(action);
    setFeedback(null);
    try {
      await perform();
      if (successMessage) setFeedback({ message: successMessage });
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : 'The request failed. Please try again.', error: true });
    } finally {
      setPending(null);
    }
  };

  const openDrawer = (next: 'create' | AdminUser) => {
    setFeedback(null);
    setName('');
    setEmail('');
    setEntraObjectId('');
    setRole(next === 'create' ? '' : next.role);
    setDrawer(next);
    dialogRef.current?.showModal();
  };

  const saveUser = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!drawer || pending || !role) return;
    if (drawer !== 'create') {
      const user = drawer;
      void runAction('role', async () => {
        await requestUsers('/api/admin/users', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: user.id, role }),
        });
        await fetchUsers();
        dialogRef.current?.close();
      }, `Role updated for ${user.name}.`);
      return;
    }
    const fullName = name.trim();
    if (!fullName) {
      setFeedback({ error: true, message: 'Enter a full name.' });
      return;
    }
    void runAction('create', async () => {
      await requestUsers('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: fullName, email: email.trim(), role, entraObjectId: entraObjectId.trim() }),
      });
      dialogRef.current?.close();
      await fetchUsers();
    }, `${fullName} was added.`);
  };

  const deleteUser = (user: AdminUser) => {
    if (!window.confirm(`Delete ${user.name} from the team?`)) return;
    const params = new URLSearchParams({ id: user.id });
    void runAction(user.id, async () => {
      await requestUsers(`/api/admin/users?${params}`, { method: 'DELETE' });
      await fetchUsers();
    }, `${user.name} was deleted.`);
  };

  const signOut = () => {
    void runAction('signout', async () => {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Could not sign out. Please try again.');
      localStorage.removeItem('currentUser');
      localStorage.removeItem('cloudalign_auth');
      router.replace('/login');
    });
  };

  const search = query.trim().toLowerCase();
  const visibleUsers = users.filter((user) =>
    (!roleFilter || user.role === roleFilter)
    && (!search || user.name.toLowerCase().includes(search) || user.email.toLowerCase().includes(search)),
  );
  const summary = [
    { label: 'All members', value: '', count: users.length, dot: 'bg-slate-400' },
    { label: 'Engineers', value: 'ENGINEER', count: users.filter((user) => user.role === 'ENGINEER').length, dot: 'bg-blue-600' },
    { label: 'Tech leads', value: 'TECH_LEAD', count: users.filter((user) => user.role === 'TECH_LEAD').length, dot: 'bg-violet-600' },
    { label: 'Admins', value: 'ADMIN', count: users.filter((user) => user.role === 'ADMIN').length, dot: 'bg-emerald-700' },
  ];

  return (
    <div className="min-h-dvh bg-[#edf0f6] text-slate-950 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] 2xl:grid-cols-[17.5rem_minmax(0,1fr)]">
      <aside className="flex items-center justify-between gap-3 bg-[#0c1730] px-4 py-4 text-[#f8fafc] lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:px-4 lg:py-8">
        <div className="flex min-w-0 items-center gap-2.5 lg:px-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#f8fafc]">
            <span className="relative size-8">
              <Image src="/images/log.png" alt="" fill sizes="32px" className="object-contain" />
            </span>
          </span>
          <span className="truncate text-lg font-bold tracking-tight lg:text-2xl">cloudalign</span>
        </div>
        <nav aria-label="Admin" className="hidden lg:mt-10 lg:block">
          <a href="/admin/users" aria-current="page" className="flex min-h-12 items-center gap-3 rounded-xl bg-[#1254da] px-4 font-semibold text-[#f8fafc] focus-visible:outline-2 focus-visible:outline-offset-2">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="9" cy="7" r="3" /><path d="M3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2H3Zm14-14a3 3 0 0 1 0 6m1 2a4 4 0 0 1 3 4v2" />
            </svg>
            Team directory
          </a>
        </nav>
        <button type="button" onClick={signOut} disabled={pending !== null} className="flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-[#cbd5e1] hover:bg-[#172441] disabled:opacity-60 lg:mt-auto lg:rounded-none lg:border-t lg:border-[#31405a] lg:pt-5 lg:text-base">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 4H5v16h5m0-8h11m-4-4 4 4-4 4" />
          </svg>
          {pending === 'signout' ? 'Signing out…' : 'Sign out'}
        </button>
      </aside>

      <main className={`min-w-0 space-y-5 px-4 py-6 sm:space-y-7 sm:px-7 lg:py-10 ${drawer ? '2xl:pr-[30rem]' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-[2rem] sm:leading-tight">Team directory</h1>
          <button ref={drawerTriggerRef} type="button" onClick={() => openDrawer('create')} disabled={pending !== null || usersLoading} className={`flex items-center gap-2 ${primaryClass}`}>
            <span aria-hidden="true" className="text-2xl font-normal leading-none">+</span> Add user
          </button>
        </div>

        <div aria-label="Filter members by role" className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-300 bg-white/60 sm:grid-cols-4">
          {summary.map(({ label, value, count, dot }, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={roleFilter === value}
              onClick={() => setRoleFilter(value)}
              className={`flex min-h-14 items-center gap-2 px-3 text-left text-sm font-medium hover:bg-blue-50 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:min-h-16 sm:gap-2.5 sm:px-4 ${index % 2 ? 'border-l border-slate-300' : ''} ${index > 1 ? 'border-t border-slate-300 sm:border-t-0' : ''} ${index === 2 ? 'sm:border-l' : ''}`}
            >
              <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${dot}`} />
              <span>{label}</span>
              <strong className="ml-auto tabular-nums sm:text-lg">{usersLoading || usersError ? '—' : count}</strong>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_minmax(7rem,0.42fr)] gap-3 sm:gap-5">
          <div className="relative min-w-0">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-600" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" />
            </svg>
            <input type="search" aria-label="Search members by name or email" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search members…" className={`pl-10 ${controlClass}`} />
          </div>
          <select aria-label="Filter by role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className={controlClass}>
            <option value="">All roles</option>
            <RoleOptions />
          </select>
        </div>

        {!drawer && feedback && <p role={feedback.error ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${feedback.error ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{feedback.message}</p>}

        <section aria-label="Members" className="rounded-xl border border-slate-300 bg-white">
          {usersLoading ? (
            <p role="status" className="p-6 text-sm text-slate-600">Loading members…</p>
          ) : usersError ? (
            <div role="alert" className="p-5 text-sm text-red-800">
              <p>Could not load members: {usersError}</p>
              <button type="button" onClick={() => { setUsersLoading(true); void fetchUsers(); }} className="mt-2 font-bold underline">Try again</button>
            </div>
          ) : !visibleUsers.length ? (
            <div className="p-6 text-sm text-slate-600">
              <p>{users.length ? 'No members match your search or role filter.' : 'No team members yet.'}</p>
              {(query || roleFilter) && <button type="button" onClick={() => { setQuery(''); setRoleFilter(''); }} className="mt-2 font-bold text-blue-700 hover:underline">Clear filters</button>}
            </div>
          ) : (
            <table role="table" aria-label="Team members" className="block w-full table-fixed text-left text-sm sm:table sm:text-base">
              <thead className="hidden bg-[#f4f6fa] text-slate-700 sm:table-header-group">
                <tr>
                  <th scope="col" className="w-[54%] rounded-tl-xl px-5 py-3.5 font-semibold">Member</th>
                  <th scope="col" className="w-[26%] px-3 py-3.5 font-semibold">Role</th>
                  <th scope="col" className="w-[20%] rounded-tr-xl px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-slate-200 sm:table-row-group sm:[&>tr:first-child]:border-t sm:[&>tr:first-child]:border-slate-200">
                {visibleUsers.map((user) => {
                  const displayRole = roles.find(({ value }) => value === user.role);
                  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase();
                  const avatarColor = avatarColors[(user.name.codePointAt(0) ?? 0) % avatarColors.length];
                  return (
                    <tr key={user.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 px-3 py-3 sm:table-row">
                      <th scope="row" className="min-w-0 text-left sm:px-5 sm:py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-semibold sm:size-12 sm:text-lg ${avatarColor}`}>{initials}</span>
                          <div className="min-w-0">
                            <span className="block break-words font-bold">{user.name}</span>
                            <span className="block break-all text-xs font-normal text-slate-600 sm:text-sm">{user.email}</span>
                          </div>
                        </div>
                      </th>
                      <td className="col-start-1 row-start-2 pl-[3.25rem] sm:px-3 sm:py-3">
                        <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-medium sm:text-sm ${displayRole?.badge || 'bg-slate-100 text-slate-700'}`}>{displayRole?.label || user.role}</span>
                      </td>
                      <td className="col-start-2 row-span-2 row-start-1 text-right sm:px-5 sm:py-3">
                        <details
                          className="relative inline-block text-left"
                          onBlur={(event) => {
                            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              event.currentTarget.open = false;
                              event.currentTarget.querySelector('summary')?.focus();
                            }
                          }}
                        >
                          <summary aria-label={`Actions for ${user.name}`} className="grid min-h-10 min-w-11 cursor-pointer list-none place-items-center rounded-lg border border-slate-300 bg-white text-lg font-bold hover:bg-slate-100 [&::-webkit-details-marker]:hidden">···</summary>
                          <div className="absolute right-0 z-10 mt-2 w-36 rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg">
                            <button type="button" disabled={pending !== null} className="block min-h-10 w-full rounded px-2 text-left hover:bg-slate-100 disabled:opacity-60" onClick={(event) => {
                              event.currentTarget.closest('details')?.removeAttribute('open');
                              openDrawer(user);
                            }}>Change role</button>
                            <button type="button" disabled={pending !== null} className="block min-h-10 w-full rounded px-2 text-left font-medium text-red-700 hover:bg-red-50 disabled:opacity-60" onClick={(event) => {
                              event.currentTarget.closest('details')?.removeAttribute('open');
                              deleteUser(user);
                            }}>Delete</button>
                          </div>
                        </details>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </main>

      <dialog
        ref={dialogRef}
        aria-labelledby="member-drawer-title"
        onClose={() => {
          setDrawer(null);
          if (document.activeElement === document.body) drawerTriggerRef.current?.focus();
        }}
        onCancel={(event) => { if (pending !== null) event.preventDefault(); }}
        className="fixed inset-0 m-0 ml-auto h-dvh max-h-none w-full max-w-[28rem] overflow-y-auto border-l border-slate-200 bg-[#fbfcfe] p-0 text-slate-950 shadow-2xl backdrop:bg-slate-900/25 2xl:backdrop:bg-transparent"
      >
        <form onSubmit={saveUser} className="flex min-h-full flex-col">
          <div className="flex items-center justify-between gap-4 px-5 pt-6 sm:px-7">
            <h2 id="member-drawer-title" className="text-2xl font-extrabold tracking-tight sm:text-[1.75rem]">{drawer === 'create' ? 'Add user' : 'Change role'}</h2>
            <button type="button" aria-label="Close drawer" disabled={pending !== null} onClick={() => dialogRef.current?.close()} className="grid size-10 place-items-center rounded-lg text-2xl text-slate-700 hover:bg-slate-100 disabled:opacity-60">×</button>
          </div>
          <div className="flex-1 space-y-6 px-5 pb-8 pt-7 sm:space-y-7 sm:px-7 sm:pt-9">
            {drawer === 'create' ? (
              <>
                <label className="block space-y-2 text-sm font-semibold sm:text-base">
                  <span>Full name</span>
                  <input type="text" name="name" autoComplete="off" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter full name" className={controlClass} />
                </label>
                <label className="block space-y-2 text-sm font-semibold sm:text-base">
                  <span>Work email</span>
                  <input type="email" name="email" autoComplete="off" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter work email" className={controlClass} />
                </label>
                <label className="block space-y-2 text-sm font-semibold sm:text-base">
                  <span>Microsoft Entra object ID</span>
                  <input type="text" name="entraObjectId" autoComplete="off" value={entraObjectId} onChange={(event) => setEntraObjectId(event.target.value)} className={controlClass} />
                  <span className="block text-xs font-normal text-slate-600">Optional for test users. Required for Microsoft sign-in.</span>
                </label>
              </>
            ) : drawer && (
              <div className="space-y-1">
                <p className="font-bold">{drawer.name}</p>
                <p className="break-all text-sm text-slate-600">{drawer.email}</p>
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="member-drawer-role" className="block text-sm font-semibold sm:text-base">Role</label>
              <select id="member-drawer-role" required value={role} onChange={(event) => setRole(event.target.value)} className={controlClass}>
                <option value="" disabled>Select a role</option>
                <RoleOptions currentRole={drawer && drawer !== 'create' ? drawer.role : undefined} />
              </select>
            </div>
            {drawer && feedback?.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{feedback.message}</p>}
          </div>
          <footer className="sticky bottom-0 flex justify-end gap-3 border-t border-slate-200 bg-[#fbfcfe] px-5 py-5 sm:px-7 sm:py-6">
            <button type="button" disabled={pending !== null} onClick={() => dialogRef.current?.close()} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold hover:bg-slate-100 disabled:opacity-60 sm:px-5 sm:text-base">Cancel</button>
            <button type="submit" disabled={pending !== null || (drawer !== null && drawer !== 'create' && role === drawer.role)} className={primaryClass}>
              {pending === 'create' || pending === 'role' ? 'Saving…' : drawer === 'create' ? 'Add user' : 'Save role'}
            </button>
          </footer>
        </form>
      </dialog>
    </div>
  );
}
