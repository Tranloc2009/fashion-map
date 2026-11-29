import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Camera,
  CheckCircle2,
  Flag,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  Send,
  Share2,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { FormField, Select, Textarea } from '../ui/Input';
import { useToast } from '../ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  checkinCommentSchema,
  checkinReportSchema,
  getCheckinVerificationLabel,
  getCheckinVisibilityLabel,
  type CheckinReportInput,
} from '../../lib/checkinEngine';
import { formatShortDate } from '../../lib/formatters';
import { api } from '../../services/api';
import type { Checkin, Shop } from '../../types/domain';

interface CheckinCardProps {
  checkin: Checkin;
  shop?: Shop;
  distanceKm?: number | null;
  isHighlighted?: boolean;
  showVisibilityLabel?: boolean;
  onUpdated?: (updated: Checkin) => void;
}

const REPORT_REASON_OPTIONS: Array<{ value: CheckinReportInput['reason']; label: string }> = [
  { value: 'inaccurate_shop', label: 'Wrong shop or outdated rack info' },
  { value: 'privacy_concern', label: 'Privacy concern (identifiable info or location)' },
  { value: 'spam_or_promo', label: 'Spam or undisclosed promotion' },
  { value: 'inappropriate_content', label: 'Inappropriate photo or text' },
  { value: 'other', label: 'Other community concern' },
];

export function CheckinCard({
  checkin,
  shop,
  distanceKm = null,
  isHighlighted = false,
  showVisibilityLabel = false,
  onUpdated,
}: CheckinCardProps) {
  const {
    user,
    likedCheckinSet,
    toggleLocalCheckinLike,
    savedCheckinSet,
    toggleSaveCheckin,
    reportedCheckinSet,
    markCheckinReported,
  } = useAppState();
  const { pushToast } = useToast();

  const [imgFailed, setImgFailed] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<CheckinReportInput['reason']>('inaccurate_shop');
  const [reportDetails, setReportDetails] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  const isLiked = likedCheckinSet.has(checkin.id);
  const isSaved = savedCheckinSet.has(checkin.id);
  const isReported = reportedCheckinSet.has(checkin.id);
  const comments = checkin.comments ?? [];
  const verificationLabel = getCheckinVerificationLabel(checkin);
  const isGpsSimulated = checkin.verificationStatus === 'gps_simulated' || checkin.method === 'gps';
  const visibility = checkin.visibility ?? 'public';

  const handleLike = async () => {
    const nextLiked = toggleLocalCheckinLike(checkin.id);
    const optimistic: Checkin = {
      ...checkin,
      likesCount: Math.max(0, checkin.likesCount + (nextLiked ? 1 : -1)),
    };
    onUpdated?.(optimistic);
    try {
      const res = await api.toggleCheckinLike(checkin.id, nextLiked);
      onUpdated?.(res.checkin);
    } catch {
      // Keep optimistic demo state
    }
  };

  const handleSave = () => {
    const nextSaved = toggleSaveCheckin(checkin.id);
    pushToast(
      nextSaved
        ? `Saved check-in from ${checkin.shopName} to your profile`
        : `Removed check-in from saved posts`,
      nextSaved ? 'success' : 'neutral'
    );
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/checkins?post=${encodeURIComponent(checkin.id)}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      pushToast(`Copied link to ${checkin.shopName} check-in`, 'success');
    } catch {
      pushToast(`Share link ready: /checkins?post=${checkin.id}`, 'neutral');
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError(null);
    const parsed = checkinCommentSchema.safeParse({ body: commentBody });
    if (!parsed.success) {
      setCommentError(parsed.error.issues[0]?.message ?? 'Enter a valid comment.');
      return;
    }

    setSubmittingComment(true);
    try {
      const res = await api.addCheckinComment(checkin.id, parsed.data, {
        displayName: user.displayName,
      });
      onUpdated?.(res.checkin);
      setCommentBody('');
      pushToast('Comment added to check-in', 'success');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Unable to post comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    const parsed = checkinReportSchema.safeParse({
      reason: reportReason,
      details: reportDetails,
    });
    if (!parsed.success) {
      setReportError(parsed.error.issues[0]?.message ?? 'Please add report details.');
      return;
    }

    setSubmittingReport(true);
    try {
      await api.reportCheckin(checkin.id, parsed.data, { displayName: user.displayName });
      markCheckinReported(checkin.id);
      setReportOpen(false);
      setReportDetails('');
      pushToast('Report submitted for moderation review', 'success');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <article
      id={`checkin-${checkin.id}`}
      data-testid="checkin-card"
      data-checkin-id={checkin.id}
      className={`bg-white rounded-xl overflow-hidden flex flex-col transition-colors ${
        isHighlighted
          ? 'border-2 border-[#111111] shadow-[0_12px_28px_-14px_rgba(17,17,17,0.2)]'
          : 'border border-[#E3E3DD]'
      }`}
    >
      {/* Photo Frame (optional, EXIF stripped on upload) */}
      {checkin.photoUrl && !imgFailed ? (
        <div className="relative aspect-[4/3] w-full bg-[#EFEFEB] overflow-hidden border-b border-[#EFEFEB]">
          <img
            src={checkin.photoUrl}
            alt={`Community check-in photo at ${checkin.shopName} in ${checkin.district}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        </div>
      ) : checkin.photoUrl && imgFailed ? (
        <div className="aspect-[4/3] w-full bg-[#EFEFEB] border-b border-[#E3E3DD] flex flex-col items-center justify-center gap-1.5 text-[#787872] px-4 text-center">
          <Camera className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-medium text-[#575752]">{checkin.shopName}</span>
        </div>
      ) : null}

      <div className="p-5 flex flex-col flex-1 space-y-3">
        {/* Clean Unboxed Metadata Header */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#575752]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <span className="font-semibold text-[#111111]">{checkin.userName}</span>
            <span aria-hidden="true">·</span>
            <span
              data-testid="checkin-verification-label"
              className={isGpsSimulated ? 'font-medium text-[#9A3412]' : 'text-[#575752]'}
            >
              {verificationLabel}
            </span>
            {showVisibilityLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#575752]">
                  {visibility === 'private' ? (
                    <Lock className="h-3 w-3" aria-hidden="true" />
                  ) : visibility === 'friends' ? (
                    <Users className="h-3 w-3" aria-hidden="true" />
                  ) : null}
                  {getCheckinVisibilityLabel(visibility)}
                </span>
              </>
            )}
          </div>
          <span className="font-mono text-[11px] text-[#787872] whitespace-nowrap">
            {formatShortDate(checkin.createdAt)}
          </span>
        </div>

        {/* Shop Link & Coarse District Only (Never exact GPS coordinates) */}
        <div className="space-y-0.5">
          <Link
            to={`/shop/${checkin.shopSlug}`}
            className="inline-flex items-center gap-1.5 font-display text-lg font-bold text-[#111111] hover:text-[#C83E2B] transition-colors"
          >
            <MapPin className="h-4 w-4 shrink-0 text-[#C83E2B]" aria-hidden="true" />
            <span>{checkin.shopName}</span>
          </Link>
          <p className="text-xs text-[#787872] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {shop?.categoryName && <span>{shop.categoryName}</span>}
            {shop?.categoryName && <span aria-hidden="true">·</span>}
            <span>{checkin.district}</span>
            {distanceKm !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#111111]">
                  {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m away` : `${distanceKm.toFixed(1)} km away`}
                </span>
              </>
            )}
            {checkin.photoUrl && checkin.photoExifStripped && (
              <>
                <span aria-hidden="true">·</span>
                <span>Photo metadata stripped</span>
              </>
            )}
          </p>
        </div>

        {/* Caption */}
        <p className="text-sm text-[#3A3A36] leading-relaxed">{checkin.note}</p>

        {/* Post Action Bar: Like, Comment, Share, Save, Report */}
        <div className="mt-auto pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              data-action="like"
              onClick={() => void handleLike()}
              aria-pressed={isLiked}
              aria-label={
                isLiked
                  ? `Unlike check-in by ${checkin.userName} at ${checkin.shopName}`
                  : `Like check-in by ${checkin.userName} at ${checkin.shopName}`
              }
              className={`min-h-[40px] px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                isLiked
                  ? 'text-[#C83E2B] bg-[#FEF6F5]'
                  : 'text-[#575752] hover:text-[#111111] hover:bg-[#F7F7F5]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isLiked ? 'fill-[#C83E2B]' : ''}`} aria-hidden="true" />
              <span className="font-mono tabular-nums">{checkin.likesCount}</span>
            </button>

            <button
              type="button"
              data-action="comment"
              onClick={() => setCommentsOpen((prev) => !prev)}
              aria-expanded={commentsOpen}
              aria-label={`Comments on ${checkin.shopName} check-in (${comments.length})`}
              className={`min-h-[40px] px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                commentsOpen
                  ? 'text-[#111111] bg-[#EFEFEB]'
                  : 'text-[#575752] hover:text-[#111111] hover:bg-[#F7F7F5]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">{comments.length}</span>
            </button>

            <button
              type="button"
              data-action="share"
              onClick={() => void handleShare()}
              aria-label={`Share check-in at ${checkin.shopName}`}
              className="min-h-[40px] px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium text-[#575752] hover:text-[#111111] hover:bg-[#F7F7F5] cursor-pointer transition-colors whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </button>

            <button
              type="button"
              data-action="save"
              onClick={handleSave}
              aria-pressed={isSaved}
              aria-label={
                isSaved
                  ? `Unsave check-in at ${checkin.shopName}`
                  : `Save check-in at ${checkin.shopName}`
              }
              className={`min-h-[40px] px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                isSaved
                  ? 'text-[#111111] bg-[#EFEFEB]'
                  : 'text-[#575752] hover:text-[#111111] hover:bg-[#F7F7F5]'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#111111]' : ''}`} aria-hidden="true" />
              <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              data-action="report"
              onClick={() => setReportOpen(true)}
              disabled={isReported}
              aria-label={`Report check-in by ${checkin.userName} at ${checkin.shopName}`}
              className={`min-h-[40px] px-2.5 rounded-md inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap ${
                isReported
                  ? 'text-[#787872] cursor-default'
                  : 'text-[#787872] hover:text-[#C83E2B] hover:bg-[#FEF6F5] cursor-pointer'
              }`}
            >
              {isReported ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reported</span>
                </>
              ) : (
                <>
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Report</span>
                </>
              )}
            </button>
            <Link
              to={`/shop/${checkin.shopSlug}`}
              aria-label={`Open ${checkin.shopName} profile`}
              className="min-h-[40px] px-2 rounded-md inline-flex items-center gap-1 text-xs font-medium text-[#575752] hover:text-[#111111] transition-colors whitespace-nowrap"
            >
              <span>Shop</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Inline Expandable Comments Drawer */}
        {commentsOpen && (
          <div
            data-testid="checkin-comments-drawer"
            className="pt-3 border-t border-[#EFEFEB] space-y-3"
          >
            {comments.length === 0 ? (
              <p className="text-xs text-[#787872]">
                No comments yet. Ask about sizing, stock, or entrance cues.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {comments.map((cmt) => (
                  <li key={cmt.id} className="rounded-lg bg-[#F7F7F5] px-3 py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#787872]">
                      <span className="font-semibold text-[#111111]">{cmt.userName}</span>
                      <span className="font-mono">{formatShortDate(cmt.createdAt)}</span>
                    </div>
                    <p className="text-xs text-[#3A3A36] leading-relaxed">{cmt.body}</p>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleCommentSubmit} noValidate className="space-y-2">
              <div className="flex items-start gap-2">
                <label htmlFor={`comment-input-${checkin.id}`} className="sr-only">
                  Add a comment on {checkin.shopName} check-in
                </label>
                <input
                  id={`comment-input-${checkin.id}`}
                  type="text"
                  value={commentBody}
                  onChange={(e) => {
                    setCommentBody(e.target.value);
                    if (commentError) setCommentError(null);
                  }}
                  placeholder="Add a sizing or stock question…"
                  maxLength={280}
                  className="flex-1 min-w-0 min-h-[40px] px-3 py-2 rounded-md border border-[#D8D8D1] bg-white text-xs text-[#111111] placeholder:text-[#787872] focus:outline-none focus:border-[#111111]"
                />
                <Button type="submit" size="sm" loading={submittingComment}>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Post
                </Button>
              </div>
              {commentError && (
                <p role="alert" className="text-xs text-[#B91C1C]">
                  {commentError}
                </p>
              )}
            </form>
          </div>
        )}
      </div>

      {/* Report Check-in Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`report-title-${checkin.id}`}
          className="fixed inset-0 z-50 bg-[#111111]/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-[#E3E3DD] rounded-xl p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#C83E2B]" aria-hidden="true" />
                <h3
                  id={`report-title-${checkin.id}`}
                  className="font-display text-lg font-bold text-[#111111]"
                >
                  Report Check-in Post
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report dialog"
                className="min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center text-[#575752] hover:bg-[#EFEFEB] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-[#575752] leading-relaxed">
              Flagging <strong className="text-[#111111]">{checkin.userName}</strong>’s post at{' '}
              <strong className="text-[#111111]">{checkin.shopName}</strong> for moderator review.
            </p>

            <form onSubmit={handleReportSubmit} noValidate className="space-y-4">
              <FormField id={`report-reason-${checkin.id}`} label="Reason" required>
                <Select
                  id={`report-reason-${checkin.id}`}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as CheckinReportInput['reason'])}
                >
                  {REPORT_REASON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                id={`report-details-${checkin.id}`}
                label="Details"
                error={reportError ?? undefined}
                required
              >
                <Textarea
                  id={`report-details-${checkin.id}`}
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => {
                    setReportDetails(e.target.value);
                    if (reportError) setReportError(null);
                  }}
                  placeholder="Share what looks inaccurate, off-topic, or sensitive…"
                  hasError={Boolean(reportError)}
                />
              </FormField>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button type="button" variant="secondary" size="sm" onClick={() => setReportOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" loading={submittingReport}>
                  Submit Report
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}
