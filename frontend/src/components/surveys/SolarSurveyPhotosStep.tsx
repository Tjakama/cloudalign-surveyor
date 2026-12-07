'use client';

import React from 'react';
import SolarSurveyPhotoCapture from './SolarSurveyPhotoCapture';
import type { SolarReportPhoto } from './solarSurveyReportUtils';

export default function SolarSurveyPhotosStep({ taskId, photos, onChange, previewOnly = false }: {
  taskId: string;
  photos: SolarReportPhoto[];
  onChange: (updatePhotos: (photos: SolarReportPhoto[]) => SolarReportPhoto[]) => void;
  previewOnly?: boolean;
}) {
  return (
    <section className="space-y-5" aria-labelledby="solar-photos-step-title">
      <h2 id="solar-photos-step-title" className="text-lg font-extrabold text-slate-900">Installation photos</h2>
      <SolarSurveyPhotoCapture taskId={taskId} photos={photos} onChange={onChange} previewOnly={previewOnly} />
    </section>
  );
}
