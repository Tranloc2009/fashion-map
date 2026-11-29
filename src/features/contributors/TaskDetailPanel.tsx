import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit3,
  MapPin,
  MessageSquare,
  Play,
  Save,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { stripImageMetadataViaCanvas } from '../../lib/checkinEngine';
import {
  clearTaskDraft,
  getTaskStateMeta,
  loadTaskDraft,
  saveTaskDraft,
  taskEvidenceSchema,
} from '../../lib/contributorEngine';
import { formatNumber, formatShortDate } from '../../lib/formatters';
import { validateUploadFile } from '../../lib/validators';
import { api } from '../../services/api';
import type { ContributorTask, RewardLedgerEntry } from '../../types/domain';

interface TaskDetailPanelProps {
  task: ContributorTask;
  onTaskUpdated: (updatedTask: ContributorTask, updatedRewardLedger?: RewardLedgerEntry[]) => void;
}

export function TaskDetailPanel({ task, onTaskUpdated }: TaskDetailPanelProps) {
  const { pushToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [evidenceNote, setEvidenceNote] = useState(task.evidenceNote ?? '');
  const [evidencePhotos, setEvidencePhotos] = useState<string[]>(task.evidencePhotos ?? []);
  const [checkedCriteria, setCheckedCriteria] = useState<number[]>([]);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(
    task.status === 'needs_revision' ||
      task.status === 'rejected' ||
      task.status === 'approved'
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Sync local composer state whenever the selected task changes
  useEffect(() => {
    const draft = loadTaskDraft(task.id);
    if (draft) {
      setEvidenceNote(draft.evidenceNote);
      setEvidencePhotos(draft.evidencePhotos);
      setCheckedCriteria(draft.checkedCriteria);
      setDraftSavedAt(draft.savedAt);
    } else {
      setEvidenceNote(task.evidenceNote ?? '');
      setEvidencePhotos(task.evidencePhotos ?? []);
      setCheckedCriteria(
        task.status === 'approved' || task.status === 'submitted'
          ? task.completionCriteria.map((_, idx) => idx)
          : []
      );
      setDraftSavedAt(null);
    }
    setValidationError(null);
    setShowFeedback(
      task.status === 'needs_revision' ||
        task.status === 'rejected' ||
        task.status === 'approved'
    );
  }, [task.id, task.status, task.evidenceNote, task.evidencePhotos, task.completionCriteria]);

  const stateMeta = getTaskStateMeta(task.status);

  const toggleCriterion = (index: number) => {
    setCheckedCriteria((prev) =>
      prev.includes(index) ? prev.filter((item) => item !== index) : [...prev, index]
    );
  };

  const runAction = async (action: 'accept' | 'start' | 'edit') => {
    setBusyAction(action);
    setValidationError(null);
    try {
      const res = await api.performContributorTaskAction(task.id, { action });
      onTaskUpdated(res.task);
      const labelMap = {
        accept: 'Task accepted and reserved in your field queue.',
        start: 'Task started. Log your field notes and upload storefront evidence below.',
        edit: 'Task reopened for editing. Update your evidence and resubmit.',
      };
      pushToast(labelMap[action], 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update task.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateUploadFile({ name: file.name, type: file.type, size: file.size });
    if (!check.valid) {
      pushToast(check.error ?? 'Unsupported image file.', 'error');
      return;
    }

    if (evidencePhotos.length >= 4) {
      pushToast('Maximum 4 evidence photos per task.', 'error');
      return;
    }

    setUploadingPhoto(true);
    try {
      const stripped = await stripImageMetadataViaCanvas(file);
      setEvidencePhotos((prev) => [...prev, stripped.dataUrl]);
      pushToast('Evidence photo uploaded with EXIF metadata stripped.', 'success');
    } catch {
      pushToast('Could not process that image file. Try a JPEG or PNG photo.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveDraft = () => {
    const saved = saveTaskDraft({
      taskId: task.id,
      evidenceNote,
      evidencePhotos,
      checkedCriteria,
    });
    setDraftSavedAt(saved.savedAt);
    setValidationError(null);
    pushToast('Task evidence draft saved locally on this device.', 'success');
  };

  const handleSubmitEvidence = async () => {
    const parsed = taskEvidenceSchema.safeParse({
      evidenceNote,
      evidencePhotos,
    });

    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Add complete field evidence before submitting.';
      setValidationError(msg);
      pushToast(msg, 'error');
      return;
    }

    setValidationError(null);
    setBusyAction('submit');
    try {
      const res = await api.performContributorTaskAction(task.id, {
        action: 'submit',
        evidenceNote: parsed.data.evidenceNote,
        evidencePhotos: parsed.data.evidencePhotos,
      });
      clearTaskDraft(task.id);
      setDraftSavedAt(null);
      onTaskUpdated(res.task, res.rewardLedger);
      setShowFeedback(true);
      pushToast('Task evidence submitted for independent moderation review.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to submit task evidence.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <article
      className="bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-6"
      aria-label={`Task detail: ${task.title}`}
    >
      {/* Header */}
      <div className="space-y-2 border-b border-[#EFEFEB] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
          <span className="font-mono">
            {task.id.toUpperCase()} · {task.campaignTitle}
          </span>
          <span className={`font-medium ${stateMeta.toneClass}`}>
            Status: {stateMeta.label}
          </span>
        </div>
        <h3 className="font-display text-2xl font-bold text-[#111111]">{task.title}</h3>
        <p className="text-sm text-[#575752] leading-relaxed">{task.description}</p>
      </div>

      {/* Assigned area, deadline, and strictly separated rewards */}
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div className="rounded-lg border border-[#EFEFEB] bg-[#FAF9F7] p-3.5 space-y-1">
          <dt className="flex items-center gap-1.5 text-xs text-[#787872]">
            <MapPin className="w-3.5 h-3.5" />
            Assigned Area
          </dt>
          <dd className="font-medium text-[#111111]">{task.assignedArea}</dd>
        </div>

        <div className="rounded-lg border border-[#EFEFEB] bg-[#FAF9F7] p-3.5 space-y-1">
          <dt className="flex items-center gap-1.5 text-xs text-[#787872]">
            <Calendar className="w-3.5 h-3.5" />
            Deadline
          </dt>
          <dd className="font-mono tabular-nums font-medium text-[#111111]">{task.dueDate}</dd>
        </div>

        <div className="rounded-lg border border-[#EFEFEB] bg-[#FAF9F7] p-3.5 space-y-1">
          <dt className="text-xs text-[#787872]">Points Reward (Non-Monetary)</dt>
          <dd className="font-mono tabular-nums font-semibold text-[#166534]">
            +{task.pointsReward} pts
          </dd>
        </div>

        <div className="rounded-lg border border-[#EFEFEB] bg-[#FAF9F7] p-3.5 space-y-1">
          <dt className="text-xs text-[#787872]">Monetary Campaign Reward</dt>
          <dd className="font-mono tabular-nums font-semibold text-[#111111]">
            {formatNumber(task.monetaryRewardVnd)} VND · DEMO
          </dd>
        </div>
      </dl>

      {/* Required evidence + Completion criteria */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
        <div className="space-y-2.5">
          <h4 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#111111]">
            <ClipboardList className="w-4 h-4 text-[#575752]" />
            Required Evidence
          </h4>
          <ul className="space-y-2 text-sm text-[#575752] list-disc pl-5">
            {task.requiredEvidence.map((item, idx) => (
              <li key={idx} className="leading-snug">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#111111]">
            <CheckCircle2 className="w-4 h-4 text-[#575752]" />
            Completion Criteria
          </h4>
          <ul className="space-y-2 text-sm text-[#575752]">
            {task.completionCriteria.map((criterion, idx) => {
              const checked = checkedCriteria.includes(idx);
              return (
                <li key={idx}>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!stateMeta.canComposeEvidence}
                      onChange={() => toggleCriterion(idx)}
                      className="mt-1 h-4 w-4 rounded border-[#D8D8D1] accent-[#111111]"
                    />
                    <span className={checked ? 'text-[#111111]' : 'text-[#575752]'}>
                      {criterion}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Action Bar: Accept Task / Start Task / Edit / View Feedback */}
      <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-[#EFEFEB]">
        {stateMeta.canAccept && (
          <Button
            size="sm"
            variant="primary"
            loading={busyAction === 'accept'}
            data-control="TASK-ACCEPT"
            onClick={() => runAction('accept')}
          >
            Accept Task
          </Button>
        )}

        {stateMeta.canStart && (
          <Button
            size="sm"
            variant="primary"
            loading={busyAction === 'start'}
            data-control="TASK-START"
            onClick={() => runAction('start')}
            className="gap-1.5"
          >
            <Play className="w-3.5 h-3.5" />
            Start Task
          </Button>
        )}

        {stateMeta.canEdit && !stateMeta.canComposeEvidence && (
          <Button
            size="sm"
            variant="secondary"
            loading={busyAction === 'edit'}
            data-control="TASK-EDIT"
            onClick={() => runAction('edit')}
            className="gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </Button>
        )}

        <Button
          size="sm"
          variant="ghost"
          data-control="TASK-VIEW-FEEDBACK"
          aria-expanded={showFeedback}
          onClick={() => setShowFeedback((prev) => !prev)}
          className="gap-1.5 border border-[#E3E3DD]"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {showFeedback ? 'Hide Feedback' : 'View Feedback'}
        </Button>

        {task.updatedAt && (
          <span className="ml-auto text-xs text-[#787872] font-mono tabular-nums">
            Updated {formatShortDate(task.updatedAt)}
          </span>
        )}
      </div>

      {/* Feedback Drawer */}
      {showFeedback && (
        <div
          className={`rounded-xl border p-4 space-y-1.5 text-sm ${
            task.status === 'needs_revision'
              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
              : task.status === 'approved'
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                : task.status === 'rejected'
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#E3E3DD] bg-[#FAF9F7] text-[#111111]'
          }`}
          role="region"
          aria-label="Moderator feedback"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <span>Review Feedback · {stateMeta.label}</span>
            {task.reviewedBy && <span className="font-mono">Reviewer: {task.reviewedBy}</span>}
          </div>
          <p className="leading-relaxed">
            {task.reviewerFeedback ?? stateMeta.defaultFeedback}
          </p>
        </div>
      )}

      {/* Evidence Composer (Active when In Progress) */}
      {stateMeta.canComposeEvidence ? (
        <div className="rounded-xl border border-[#E3E3DD] bg-[#FAF9F7] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-base font-bold text-[#111111]">
              Field Evidence &amp; Submission
            </h4>
            {draftSavedAt && (
              <span className="text-xs font-mono text-[#166534]">
                Draft saved locally
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`task-note-${task.id}`}
              className="block text-xs font-medium text-[#111111]"
            >
              Field Verification Notes <span className="text-[#C83E2B]">*</span>
            </label>
            <textarea
              id={`task-note-${task.id}`}
              rows={4}
              value={evidenceNote}
              onChange={(e) => {
                setEvidenceNote(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Document exact floor/stair access, confirmed opening hours, and observed min–max VND garment prices..."
              className="w-full px-3.5 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
            />
            {validationError && <p className="text-xs text-[#B91C1C]">{validationError}</p>}
          </div>

          {/* Evidence Photo Upload */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#111111]">
                Evidence Photos ({evidencePhotos.length}/4 · EXIF stripped on upload)
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="sr-only"
                aria-label="Upload evidence photo file"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={uploadingPhoto}
                data-control="TASK-UPLOAD-EVIDENCE"
                onClick={() => fileInputRef.current?.click()}
                className="gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Evidence
              </Button>
            </div>

            {evidencePhotos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {evidencePhotos.map((src, idx) => (
                  <div
                    key={`${task.id}-photo-${idx}`}
                    className="relative rounded-lg overflow-hidden border border-[#E3E3DD] bg-white aspect-[4/3]"
                  >
                    <img
                      src={src}
                      alt={`Evidence photo ${idx + 1} for ${task.title}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEvidencePhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove evidence photo ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md bg-black/75 text-white hover:bg-black"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E3E3DD]">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              data-control="TASK-SAVE-DRAFT"
              onClick={handleSaveDraft}
              className="gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              Save Draft
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              loading={busyAction === 'submit'}
              data-control="TASK-SUBMIT"
              onClick={handleSubmitEvidence}
              className="gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              Submit
            </Button>
          </div>
        </div>
      ) : (
        /* Read-only summary of logged evidence when submitted / approved / needs_revision */
        (task.evidenceNote || (task.evidencePhotos && task.evidencePhotos.length > 0)) && (
          <div className="rounded-xl border border-[#EFEFEB] bg-[#FAF9F7] p-4 space-y-3">
            <h4 className="text-xs font-medium text-[#787872]">Logged Field Evidence</h4>
            {task.evidenceNote && (
              <p className="text-sm text-[#111111] leading-relaxed">{task.evidenceNote}</p>
            )}
            {task.evidencePhotos && task.evidencePhotos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {task.evidencePhotos.map((src, idx) => (
                  <div
                    key={`${task.id}-logged-${idx}`}
                    className="rounded-lg overflow-hidden border border-[#E3E3DD] bg-white aspect-[4/3]"
                  >
                    <img
                      src={src}
                      alt={`Logged evidence ${idx + 1} for ${task.title}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      )}
    </article>
  );
}
