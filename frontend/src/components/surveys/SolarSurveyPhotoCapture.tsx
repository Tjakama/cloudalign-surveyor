'use client';

import Image from 'next/image';
import React, { ChangeEvent, useState } from 'react';
import type { SolarReportPhoto } from './solarSurveyReportUtils';
import { uploadSolarPhoto } from './solarSurveyPhotoUtils';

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
  taskId: string;
  photos: SolarReportPhoto[];
  onChange: (updatePhotos: (photos: SolarReportPhoto[]) => SolarReportPhoto[]) => void;
  previewOnly?: boolean;
}

export default function SolarSurveyPhotoCapture({ taskId, photos, onChange, previewOnly = false }: SolarSurveyPhotoCaptureProps) {
  const [busyCategories, setBusyCategories] = useState<string[]>([]);
  const [error, setError] = useState('');

  const handleCapture = async (event: ChangeEvent<HTMLInputElement>, categoryId: string) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const category = REQUIRED_SOLAR_PHOTO_CATEGORIES.find((item) => item.id === categoryId);
    if (!category) return;

    const replacePhoto = (photo: SolarReportPhoto) => {
      onChange((current) => [...current.filter((item) => item.category !== category.title), photo]);
    };
    setBusyCategories((current) => [...current, categoryId]);
    setError('');
    try {
      if (previewOnly) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this image.'));
          reader.onerror = () => reject(new Error('Could not read this image.'));
          reader.readAsDataURL(file);
        });
        replacePhoto({
          id: crypto.randomUUID(), name: file.name, category: category.title, caption: category.caption, dataUrl,
        });
        return;
      }
      const captured = await uploadSolarPhoto(taskId, file, category.title, category.caption);
      replacePhoto(captured);
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not add this photo.');
    } finally {
      setBusyCategories((current) => current.filter((id) => id !== categoryId));
    }
  };

  return (
    <section className="space-y-4">
      <div>
        <h3 className="border-b border-slate-800 pb-2 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
          3. Required Site Photos
        </h3>
        <p className="mt-2 text-xs leading-5 text-slate-600">
          Take clear photos of all three locations. On a phone, choose <strong className="text-slate-800">Take photo</strong> to open the rear camera. Photos upload securely to the survey report.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {REQUIRED_SOLAR_PHOTO_CATEGORIES.map((category) => {
          const photo = photos.find((item) => item.category === category.title);
          const busy = busyCategories.includes(category.id);
          const preview = photo?.dataUrl || (photo?.storagePath ? `/api/tasks/${encodeURIComponent(taskId)}/photos?path=${encodeURIComponent(photo.storagePath)}` : undefined);
          return (
            <article key={category.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-900">{category.title}</h4>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-extrabold uppercase ${photo ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                  {photo ? 'Captured' : 'Required'}
                </span>
              </div>
              <p className="min-h-10 text-[11px] leading-5 text-slate-600">{category.instruction}</p>
              {photo ? (
                <div className="relative h-36 overflow-hidden rounded-xl border border-slate-200">
                  {preview && <Image src={preview} alt={photo.caption} fill unoptimized className="object-cover" />}
                </div>
              ) : (
                <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-3xl" aria-hidden="true">📷</div>
              )}
              <label className={`flex cursor-pointer items-center justify-center rounded-xl px-3 py-2.5 text-xs font-bold transition-colors ${photo ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50' : 'bg-emerald-600 text-white hover:bg-emerald-500'} ${busy ? 'pointer-events-none opacity-60' : ''}`}>
                {busy ? 'Resizing and uploading…' : photo ? 'Retake / replace photo' : 'Take photo'}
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

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <p className="text-xs text-slate-700">{photos.filter((photo) => REQUIRED_SOLAR_PHOTO_CATEGORIES.some((category) => category.title === photo.category)).length} of {REQUIRED_SOLAR_PHOTO_CATEGORIES.length} required photos captured</p>
        <p className="text-[10px] text-slate-500">{previewOnly ? 'Preview photos stay on this page and are not uploaded.' : 'Photos are resized and stored separately from report data.'}</p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </section>
  );
}
