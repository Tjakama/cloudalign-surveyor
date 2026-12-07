'use client';

import React, { useState, useEffect } from 'react';

interface User {
  id: string;
  name: string;
}

interface AssignTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTaskDispatched?: () => void;
}

export default function AssignTaskModal({ isOpen, onClose, onTaskDispatched }: AssignTaskModalProps) {
  const [engineers, setEngineers] = useState<User[]>([]);
  const [selectedEngineerId, setSelectedEngineerId] = useState('');
  const [clientName, setClientName] = useState('');
  const [siteName, setSiteName] = useState('');
  const [location, setLocation] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [surveyType, setSurveyType] = useState('Solar & Power Audit');
  const [loading, setLoading] = useState(false);
  const [engineersError, setEngineersError] = useState('');
  const [dispatchError, setDispatchError] = useState('');

  // Fetch users dynamically from the database on component mount
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    void fetch('/api/tasks/engineers', { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Could not load field engineers.');
        if (controller.signal.aborted) return;
        const list = data.engineers as User[];
        setEngineers(list);
        setSelectedEngineerId(list[0]?.id || '');
        setEngineersError(list.length ? '' : 'No field engineers are available.');
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setEngineers([]);
          setSelectedEngineerId('');
          setEngineersError(error instanceof Error ? error.message : 'Could not load field engineers.');
        }
      });
    return () => controller.abort();
  }, [isOpen]);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEngineerId || loading) return;
    setLoading(true);
    setDispatchError('');

    const payload = {
      clientName,
      siteName,
      location,
      contactPerson,
      contactPhone,
      surveyType,
      assignedEngineerId: selectedEngineerId,
      status: 'Assigned',
    };

    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        onTaskDispatched?.();
        onClose();
      } else {
        setDispatchError(data.error || 'Failed to dispatch task.');
      }
    } catch (err) {
      setDispatchError(err instanceof Error ? err.message : 'Failed to dispatch task.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-[#0B0F19] border border-slate-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-6">
        
        {/* Header */}
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-black text-white">Assign New Survey Task</h2>
            <p className="text-xs text-slate-400 mt-1">
              Dispatch a field engineer team to conduct site technical inspections.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg">✕</button>
        </div>

        <form onSubmit={handleDispatch} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Client / Organization Name</label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Wolfwave Technologies"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Site Facility Name</label>
            <input
              type="text"
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="e.g. Mohale Lodge"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Geographical Location / Coordinates</label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. -29.3151, 27.4854 or Ha Foso, Maseru"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Contact Person</label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. Mr. Mabea"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Contact Phone</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="e.g. +266 5800 0000"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Survey Type</label>
            <select
              value={surveyType}
              onChange={(e) => setSurveyType(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white"
            >
              <option value="Solar & Power Audit">Solar & Power Audit</option>
              <option value="Wi-Fi & Network Survey">Wi-Fi & Network Survey</option>
            </select>
          </div>

          {/* Dynamic Assigned Field Engineer Select Dropdown */}
          <div>
            <label htmlFor="assigned-field-engineer" className="block text-xs font-bold text-slate-300 mb-1">Assigned Field Engineer</label>
            <select
              id="assigned-field-engineer"
              required
              disabled={!engineers.length}
              value={selectedEngineerId}
              onChange={(e) => setSelectedEngineerId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white"
            >
              {!engineers.length && <option value="">{engineersError ? 'No engineers available' : 'Loading engineers…'}</option>}
              {engineers.map((eng) => (
                <option key={eng.id} value={eng.id}>
                  {eng.name}
                </option>
              ))}
            </select>
            {engineersError && <p role="alert" className="mt-2 text-xs text-red-700">{engineersError}</p>}
          </div>

          {dispatchError && <p role="alert" className="text-xs text-red-700">{dispatchError}</p>}
          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !selectedEngineerId}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30"
            >
              {loading ? 'Dispatching...' : 'Dispatch Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
