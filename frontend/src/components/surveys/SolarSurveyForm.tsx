'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SolarSurveyBomStep from './SolarSurveyBomStep';
import SolarSurveyPhotosStep from './SolarSurveyPhotosStep';
import SolarSurveySystemStep from './SolarSurveySystemStep';
import { REQUIRED_SOLAR_PHOTO_CATEGORIES } from './SolarSurveyPhotoCapture';
import { buildSolarBom, getCombinerBoxRecommendation, getInitialSolarSurveyDraft } from './solarSurveyDraftUtils';
import type { SolarSurveyDraft, SolarSurveyTaskData } from './solarSurveyDraftUtils';
import { migrateInlineSolarPhotos } from './solarSurveyPhotoUtils';
import type { SolarReportContent } from './solarSurveyReportUtils';

const steps = [
  { title: 'System details', subtitle: 'Location, load and mounting area' },
  { title: 'Installation photos', subtitle: 'Panel area, inverter and DB' },
  { title: 'BOM review', subtitle: 'Confirm equipment and quantities' },
] as const;
const EMPTY_SURVEY_DATA: NonNullable<SolarSurveyTaskData['surveyData']> = {};

interface SolarSurveyFormProps {
  taskId: string;
  taskData?: SolarSurveyTaskData;
  onSubmitted?: () => void;
}

export default function SolarSurveyForm({ taskId, taskData, onSubmitted }: SolarSurveyFormProps) {
  const assignedSurveyData = taskData?.surveyData || EMPTY_SURVEY_DATA;
  const assignedReport = useMemo(
    () => (assignedSurveyData.solarReport || taskData?.solarReport || {}) as Partial<SolarReportContent>,
    [assignedSurveyData.solarReport, taskData?.solarReport],
  );
  const [draft, setDraft] = useState<SolarSurveyDraft>(() => getInitialSolarSurveyDraft(taskData));
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [saveMessage, setSaveMessage] = useState('Draft saved when you edit');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [reportStatus, setReportStatus] = useState(assignedReport.status || 'Draft');
  const [reviewNote] = useState(assignedReport.reviewNote || '');
  const editVersionRef = useRef(assignedReport.editVersion || 0);
  const firstAutosaveRef = useRef(true);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const updateDraft = useCallback((field: keyof SolarSurveyDraft, value: string | number) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setSaveMessage('Unsaved changes');
  }, []);

  const persistDraft = useCallback(async (snapshot: SolarSurveyDraft) => {
    const save = async () => {
      if (submitted) return false;
      setSavingDraft(true);
      setSaveMessage('Saving draft…');
      setError('');
      try {
        const storedPhotos = await migrateInlineSolarPhotos(taskId, snapshot.photos);
        const savedDraft = { ...snapshot, photos: storedPhotos };
        if (storedPhotos.some((photo, index) => photo.storagePath !== snapshot.photos[index]?.storagePath)) {
          setDraft((current) => ({ ...current, photos: storedPhotos }));
        }
        const response = await fetch('/api/tasks', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: taskId,
            expectedVersion: editVersionRef.current,
            surveyData: {
              solarDraft: savedDraft,
              solarReport: {
                ...assignedReport,
                status: reportStatus === 'Needs changes' ? 'Needs changes' : 'Draft',
                reviewNote,
                additionalMaterials: snapshot.additionalMaterials,
              },
            },
          }),
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || 'Could not save the draft.');
        const savedReport = result.task?.surveyData?.solarReport;
        if (typeof savedReport?.editVersion === 'number') editVersionRef.current = savedReport.editVersion;
        setSaveMessage(`Saved ${new Date(savedReport?.updatedAt || Date.now()).toLocaleTimeString()}`);
        return true;
      } catch (draftError) {
        setSaveMessage('Draft not saved');
        setError(draftError instanceof Error ? draftError.message : 'Could not save the draft.');
        return false;
      } finally {
        setSavingDraft(false);
      }
    };

    const nextSave = savingQueueRef.current.catch(() => undefined).then(save);
    savingQueueRef.current = nextSave;
    return nextSave;
  }, [assignedReport, reportStatus, reviewNote, submitted, taskId]);

  const serializedDraft = JSON.stringify(draft);
  useEffect(() => {
    if (firstAutosaveRef.current) {
      firstAutosaveRef.current = false;
      return;
    }
    if (submitted) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      void persistDraft(JSON.parse(serializedDraft) as SolarSurveyDraft);
    }, 900);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [persistDraft, serializedDraft, submitted]);

  const handleAutoDetectGps = () => {
    if (!navigator.geolocation) {
      setError('Location services are not supported by this browser.');
      return;
    }
    setGpsLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateDraft('coordinates', `${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}`);
        setGpsLoading(false);
      },
      (gpsError) => {
        setError(gpsError.message || 'Unable to retrieve GPS. Check browser location permission.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const requiredPhotosCaptured = REQUIRED_SOLAR_PHOTO_CATEGORIES.every((category) =>
    draft.photos.some((photo) => photo.category === category.title),
  );
  const requiredPhotosCount = REQUIRED_SOLAR_PHOTO_CATEGORIES.length;
  const capturedRequiredPhotosCount = REQUIRED_SOLAR_PHOTO_CATEGORIES.filter((category) =>
    draft.photos.some((photo) => photo.category === category.title),
  ).length;
  const remainingRequiredPhotosCount = requiredPhotosCount - capturedRequiredPhotosCount;

  const goForward = () => {
    setError('');
    if (currentStep === 0) {
      if (!draft.coordinates.trim() || !draft.peakLoad.trim() || !draft.structureArea.trim() || !draft.roofingSpec.trim()) {
        setError('Complete the GPS, system load, mounting area and roof details to continue.');
        return;
      }
    }
    if (currentStep === 1 && !requiredPhotosCaptured) {
      setError('Capture all three required installation photos before continuing.');
      return;
    }
    setCurrentStep((step) => Math.min(step + 1, steps.length - 1));
  };

  const handleSubmit = async () => {
    const recommendation = getCombinerBoxRecommendation(draft.pvStringCount);
    const submissionDraft = draft.combinerBoxType === 'Not required'
      ? draft
      : { ...draft, combinerBoxType: recommendation?.type || '', combinerBoxQty: recommendation?.quantity || 0 };
    if (!Number.isInteger(draft.pvStringCount) || draft.pvStringCount < 1) {
      setCurrentStep(2);
      setError('Enter the planned number of PV input strings.');
      return;
    }
    if (draft.combinerBoxType === 'Not required' && !draft.combinerBoxSpecs.trim()) {
      setCurrentStep(2);
      setError('Add the reason a combiner box is not required.');
      return;
    }
    if (draft.combinerBoxType !== 'Not required' && !recommendation) {
      setCurrentStep(2);
      setError('The combiner box could not be selected from the planned PV string count.');
      return;
    }
    const acConductorComplete = [
      [draft.houseWireRedSize, draft.houseWireRedLength],
      [draft.houseWireBlackSize, draft.houseWireBlackLength],
      [draft.houseWireEarthSize, draft.houseWireEarthLength],
    ].every(([size, length]) => Boolean(size?.trim()) && Number(length) > 0);
    if (!acConductorComplete) {
      setCurrentStep(2);
      setError('Choose a size and enter a run length for the red, black, and earth AC wires.');
      return;
    }
    const solarCableComplete = [
      [draft.solarCableRedSize, draft.solarCableRedLength],
      [draft.solarCableBlackSize, draft.solarCableBlackLength],
    ].every(([size, length]) => Boolean(size?.trim()) && Number(length) > 0);
    if (!solarCableComplete) {
      setCurrentStep(2);
      setError('Choose sizes and enter run lengths for both red and black solar cables.');
      return;
    }
    const hasBattery = Boolean(draft.batteryName.trim() || draft.batterySpecs.trim() || draft.batteryQty > 0);
    const batteryCableComplete = [
      [draft.batteryCableRedSize, draft.batteryCableRedLength],
      [draft.batteryCableBlackSize, draft.batteryCableBlackLength],
    ].every(([size, length]) => Boolean(size?.trim()) && Number(length) > 0);
    if (hasBattery && !batteryCableComplete) {
      setCurrentStep(2);
      setError('Choose sizes and enter run lengths for both red and black battery cables, or remove battery storage from the BOM.');
      return;
    }
    if (buildSolarBom(draft).length === 0) {
      setCurrentStep(2);
      setError('Add at least one material to the BOM before submitting the survey.');
      return;
    }
    if (!requiredPhotosCaptured) {
      setCurrentStep(1);
      setError('Capture all three required installation photos before submitting.');
      return;
    }
    setLoading(true);
    setError('');
    setSubmitted(true);
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

    const materialsBOM = buildSolarBom(submissionDraft);
    const solarReport = {
      ...assignedReport,
      status: 'Submitted',
      reviewNote: '',
      additionalMaterials: draft.additionalMaterials,
      photos: draft.photos,
      editVersion: editVersionRef.current,
    };
    try {
      await savingQueueRef.current;
      const storedPhotos = await migrateInlineSolarPhotos(taskId, draft.photos);
      setDraft((current) => ({ ...current, photos: storedPhotos }));
      solarReport.photos = storedPhotos;
      const response = await fetch('/api/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: taskId,
          expectedVersion: editVersionRef.current,
          clientName: taskData?.clientName || assignedSurveyData.clientName || '',
          siteName: taskData?.siteName || assignedSurveyData.siteName || taskData?.clientName || assignedSurveyData.clientName || '',
          location: draft.coordinates,
          contactPerson: taskData?.contactPerson || assignedSurveyData.contactPerson || '',
          contactPhone: taskData?.contactPhone || assignedSurveyData.contactPhone || '',
          status: 'PENDING_REVIEW',
          surveyData: {
            ...assignedSurveyData,
            surveyType: assignedSurveyData.surveyType || 'Solar & Power Audit',
            clientName: taskData?.clientName || assignedSurveyData.clientName || '',
            siteName: taskData?.siteName || assignedSurveyData.siteName || '',
            location: draft.coordinates,
            contactPerson: taskData?.contactPerson || assignedSurveyData.contactPerson || '',
            contactPhone: taskData?.contactPhone || assignedSurveyData.contactPhone || '',
            peakLoad: draft.peakLoad,
            structureArea: draft.structureArea,
            roofingSpec: draft.roofingSpec,
            materialsBOM,
            solarDraft: { ...submissionDraft, photos: storedPhotos },
            solarReport,
          },
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not submit the survey.');
      const savedVersion = result.task?.surveyData?.solarReport?.editVersion;
      if (typeof savedVersion === 'number') editVersionRef.current = savedVersion;
      setReportStatus('Submitted');
      setSaveMessage('Survey submitted to the Tech Lead');
      onSubmitted?.();
    } catch (submitError) {
      setSubmitted(false);
      setError(submitError instanceof Error ? submitError.message : 'Could not submit the survey.');
    } finally {
      setLoading(false);
    }
  };

  const bom = buildSolarBom(draft);
  const assignmentName = taskData?.siteName || assignedSurveyData.siteName || taskData?.clientName || assignedSurveyData.clientName || 'Assigned site';

  if (submitted && reportStatus === 'Submitted') {
    return (
      <section className="mx-auto max-w-3xl rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-700" aria-hidden="true">✓</div>
        <h2 className="mt-4 text-xl font-extrabold text-slate-900">Survey sent for review</h2>
        <p className="mt-2 text-sm text-slate-600">Your photos, site details and materials summary have been sent to the Tech Lead.</p>
        <p className="mt-4 text-xs text-slate-500">{assignmentName}</p>
      </section>
    );
  }

  return (
    <form onSubmit={(event) => event.preventDefault()} className="mx-auto max-w-5xl space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Solar site survey</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">{assignmentName}</h1>
          <p className="mt-1 text-sm text-slate-600">Client and contact details come from the Tech Lead’s assignment.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-right">
          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">Report status</span>
          <span className="text-sm font-bold text-slate-800">{reportStatus}</span>
        </div>
      </header>

      {reportStatus === 'Needs changes' && reviewNote && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-extrabold uppercase text-amber-800">Tech Lead feedback</p><p className="mt-1 whitespace-pre-wrap text-sm text-amber-900">{reviewNote}</p></div>}

      <nav aria-label="Survey progress" className="grid grid-cols-3 gap-2">
        {steps.map((step, index) => {
          const complete = index < currentStep || (index === 1 && requiredPhotosCaptured && currentStep > 1);
          const active = index === currentStep;
          return (
            <div key={step.title} aria-current={active ? 'step' : undefined} className={`rounded-xl border p-3 ${active ? 'border-blue-300 bg-blue-50' : complete ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
              <p className={`text-[10px] font-extrabold uppercase tracking-wide ${active ? 'text-blue-700' : complete ? 'text-emerald-700' : 'text-slate-500'}`}>Step {index + 1}{complete ? ' · Done' : ''}</p>
              <p className="mt-1 text-xs font-bold text-slate-900">{step.title}</p>
              <p className="mt-0.5 hidden text-[10px] text-slate-500 sm:block">{step.subtitle}</p>
            </div>
          );
        })}
      </nav>

      <div className="min-h-72">
        {currentStep === 0 && <SolarSurveySystemStep draft={draft} onChange={updateDraft} onDetectGps={handleAutoDetectGps} gpsLoading={gpsLoading} />}
        {currentStep === 1 && <SolarSurveyPhotosStep taskId={taskId} photos={draft.photos} onChange={(photos) => { setDraft((current) => ({ ...current, photos })); setSaveMessage('Unsaved changes'); }} />}
        {currentStep === 2 && <SolarSurveyBomStep draft={draft} bom={bom} onChange={updateDraft} />}
      </div>

      <footer className="sticky bottom-0 z-20 -mx-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 shadow-[0_-10px_24px_rgba(15,23,42,0.08)] backdrop-blur sm:-mx-8 sm:px-8">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void persistDraft(draft)} disabled={savingDraft || loading} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{savingDraft ? 'Saving…' : 'Save draft'}</button>
            <span role="status" aria-live="polite" className="text-xs text-slate-500">{saveMessage}</span>
          </div>
          <p className="mt-2 text-xs font-semibold text-slate-600" aria-live="polite">
            {currentStep === 0 && 'Next: complete the site details, then continue to installation photos.'}
            {currentStep === 1 && (requiredPhotosCaptured
              ? `All ${requiredPhotosCount} required photos captured. Continue to BOM review.`
              : `${remainingRequiredPhotosCount} of ${requiredPhotosCount} required photos remaining. Capture them to continue to BOM review.`)}
            {currentStep === 2 && (requiredPhotosCaptured
              ? 'Final step: review the materials and submit this survey to the Tech Lead.'
              : `Capture the remaining ${remainingRequiredPhotosCount} required photo${remainingRequiredPhotosCount === 1 ? '' : 's'} before submitting.`)}
          </p>
        </div>
        <div className="ml-auto flex shrink-0 gap-2">
          {currentStep > 0 && <button type="button" onClick={() => { setError(''); setCurrentStep((step) => Math.max(0, step - 1)); }} className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Back</button>}
          {currentStep < steps.length - 1 ? (
            <button type="button" onClick={goForward} disabled={currentStep === 1 && !requiredPhotosCaptured} className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600">{currentStep === 0 ? 'Continue to photos' : requiredPhotosCaptured ? 'Continue to BOM review' : `Capture ${remainingRequiredPhotosCount} more photo${remainingRequiredPhotosCount === 1 ? '' : 's'}`}</button>
          ) : (
            <button type="button" onClick={() => void handleSubmit()} disabled={loading || !requiredPhotosCaptured} className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">{loading ? 'Submitting…' : 'Submit survey to Tech Lead'}</button>
          )}
        </div>
        {error && <p role="alert" className="w-full rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      </footer>
    </form>
  );
}
