'use client';

import Image from 'next/image';
import React, { ChangeEvent, useState } from 'react';
import type { SolarReportPhoto } from './solarSurveyReportUtils';
import { prepareSolarPhoto } from './solarSurveyPhotoUtils';

export const REQUIRED_SOLAR_PHOTO_CATEGORIES = [
  {
    id: 'panel-mounting-area',
    title: 'Panel mounting area',
    instruction: 'Show the proposed roof or ground area where the solar panels will be mounted.',
    caption: 'Proposed panel mounting area',
  },
  {
    id: 'inverter-location',
    title: 'Inverter location',
    instruction: 'Show the wall or space where the inverter will be installed.',
    caption: 'Proposed inverter installation location',
  },
  {
    id: 'distribution-board',
    title: 'Distribution board (DB)',
    instruction: 'Show the existing DB and enough surrounding area to assess the connection point.',
    caption: 'Existing distribution board and connection area',
  },
] as const;

interface SolarSurveyPhotoCaptureProps {
  photos: SolarReportPhoto[];
  onChange: (photos: SolarReportPhoto[]) => void;
}

export default function SolarSurveyPhotoCapture({ photos, onChange }: SolarSurveyPhotoCaptureProps) {
  const [busyCategory, setBusyCategory] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleCapture = async (event: ChangeEvent<HTMLInputElement>, categoryId: string) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const category = REQUIRED_SOLAR_PHOTO_CATEGORIES.find((item) => item.id === categoryId);
    if (!category) return;

    setBusyCategory(categoryId);
    setError('');
    try {
      const captured = await prepareSolarPhoto(file, category.title, category.caption);
      onChange([...photos.filter((photo) => photo.category !== category.title), captured]);
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not add this photo.');
    } finally {
      setBusyCategory(null);
    }
  };

  return (
    <section className="space-y-4">
      <div>
        <h3 className="border-b border-slate-800 pb-2 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
          3. Required Site Photos
        </h3>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          Take clear photos of all three locations. On a phone, choose <strong className="text-slate-200">Take photo</strong> to open the rear camera. These photos will be attached to the survey report for the Engineer and Tech Lead.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {REQUIRED_SOLAR_PHOTO_CATEGORIES.map((category) => {
          const photo = photos.find((item) => item.category === category.title);
          const busy = busyCategory === category.id;
          return (
            <article key={category.id} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-xs font-bold text-white">{category.title}</h4>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-extrabold uppercase ${photo ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'}`}>
                  {photo ? 'Captured' : 'Required'}
                </span>
              </div>
              <p className="min-h-10 text-[11px] leading-5 text-slate-400">{category.instruction}</p>
              {photo ? (
                <div className="relative h-36 overflow-hidden rounded-xl border border-slate-800">
                  <Image src={photo.dataUrl} alt={photo.caption} fill unoptimized className="object-cover" />
                </div>
              ) : (
                <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/60 text-3xl" aria-hidden="true">📷</div>
              )}
              <label className={`flex cursor-pointer items-center justify-center rounded-xl px-3 py-2.5 text-xs font-bold transition-colors ${photo ? 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800' : 'bg-emerald-600 text-white hover:bg-emerald-500'} ${busy ? 'pointer-events-none opacity-60' : ''}`}>
                {busy ? 'Preparing photo…' : photo ? 'Retake / replace photo' : 'Take photo'}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(event) => handleCapture(event, category.id)}
                  disabled={busy}
                  className="sr-only"
                  aria-label={`Take photo: ${category.title}`}
                />
              </label>
            </article>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-4 py-3">
        <p className="text-xs text-slate-300">{photos.filter((photo) => REQUIRED_SOLAR_PHOTO_CATEGORIES.some((category) => category.title === photo.category)).length} of {REQUIRED_SOLAR_PHOTO_CATEGORIES.length} required photos captured</p>
        <p className="text-[10px] text-slate-500">Photos are resized before saving to the survey.</p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}
    </section>
  );
}
