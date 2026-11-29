import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Users,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { SkeletonBlock } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  invitationRegistrationSchema,
  type InvitationEvaluation,
} from '../../lib/contributorEngine';
import { api } from '../../services/api';
import type { ContributorInvitation } from '../../types/domain';

const DEMO_TOKEN_PRESETS = [
  { token: 'SAIGON-SCOUT-2026', label: 'Valid Token' },
  { token: 'SAIGON-EXPIRED-25', label: 'Expired Token' },
  { token: 'SAIGON-REVOKED-09', label: 'Revoked Token' },
  { token: 'SAIGON-FULL-LIMIT', label: 'Usage Limit Reached' },
];

export function ContributorInvitationPage() {
  const { token: routeToken } = useParams<{ token?: string }>();
  const navigate = useNavigate();
  const { registerDemo } = useAppState();
  const { pushToast } = useToast();

  const [tokenInput, setTokenInput] = useState(routeToken ?? 'SAIGON-SCOUT-2026');
  const [activeToken, setActiveToken] = useState(routeToken ?? '');
  const [loading, setLoading] = useState(Boolean(routeToken));
  const [invitation, setInvitation] = useState<ContributorInvitation | null>(null);
  const [evaluation, setEvaluation] = useState<InvitationEvaluation | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Registration state (shown only when token is valid)
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [completedProfile, setCompletedProfile] = useState<{
    displayName: string;
    username: string;
    email: string;
    campaignTitle: string;
    districtFocus: string;
  } | null>(null);

  const inspectToken = useCallback(async (rawToken: string) => {
    const cleaned = rawToken.trim();
    if (!cleaned) {
      setInvitation(null);
      setEvaluation(null);
      setActiveToken('');
      return;
    }

    setLoading(true);
    setLookupError(null);
    setCompletedProfile(null);
    setFieldErrors({});
    setActiveToken(cleaned);

    try {
      const res = await api.getInvitationByToken(cleaned);
      setInvitation(res.invitation);
      setEvaluation(res.evaluation);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Unable to verify invitation token.');
      setInvitation(null);
      setEvaluation(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (routeToken) {
      setTokenInput(routeToken);
      void inspectToken(routeToken);
    } else {
      setActiveToken('');
      setInvitation(null);
      setEvaluation(null);
      setLoading(false);
    }
  }, [routeToken, inspectToken]);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) {
      pushToast('Enter an invitation token to verify.', 'error');
      return;
    }
    navigate(`/contributors/invite/${encodeURIComponent(cleaned)}`);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeToken || !evaluation?.canRegister) return;

    const parsed = invitationRegistrationSchema.safeParse({
      displayName,
      username,
      email,
      password,
      confirmPassword,
      acceptTerms,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      pushToast(parsed.error.issues[0]?.message ?? 'Please fix the highlighted fields.', 'error');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await api.registerWithInvitation(activeToken, parsed.data);
      setInvitation(res.invitation);
      setEvaluation(res.evaluation);
      setCompletedProfile(res.registered);

      // Activate local Demo Mode contributor preview session (never persists password)
      registerDemo({
        displayName: res.registered.displayName,
        username: res.registered.username,
        email: res.registered.email,
        rememberSession: false,
        role: 'contributor',
      });
      setPassword('');
      setConfirmPassword('');
      pushToast('Demo contributor onboarding complete. Portal unlocked.', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Invitation registration could not be completed.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusIcon = () => {
    if (!evaluation) return <KeyRound className="w-5 h-5 text-[#111111]" />;
    switch (evaluation.status) {
      case 'valid':
        return <CheckCircle2 className="w-5 h-5 text-[#166534]" />;
      case 'expired':
        return <Clock className="w-5 h-5 text-[#B45309]" />;
      case 'revoked':
        return <Ban className="w-5 h-5 text-[#B91C1C]" />;
      case 'limit_reached':
        return <Users className="w-5 h-5 text-[#9A3412]" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-[#B91C1C]" />;
    }
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-8 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/contributors"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#575752] hover:text-[#111111]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Contributor Recruitment
          </Link>
          <span className="text-xs font-mono text-[#787872]">
            Invitation Flow · Demo Prototype Mode
          </span>
        </div>

        {/* INVITATION LANDING & LOOKUP */}
        <section className="rounded-2xl border border-[#E3E3DD] bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#111111]">
              Contributor Invitation Onboarding
            </h1>
            <p className="text-sm text-[#575752] leading-relaxed max-w-2xl">
              Verify your Ho Chi Minh City field scout invitation token to unlock campaign tasks and
              the Contributor Portal. Prototype onboarding activates a clearly marked Demo Mode
              session without live Supabase authentication.
            </p>
          </div>

          <form
            onSubmit={handleLookupSubmit}
            className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <label htmlFor="invite-token-input" className="block text-xs font-medium text-[#111111]">
                Invitation Token
              </label>
              <input
                id="invite-token-input"
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Enter token, e.g. SAIGON-SCOUT-2026"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white font-mono text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>
            <Button type="submit" data-control="INVITE-CHECK-TOKEN" className="shrink-0">
              Verify Token
            </Button>
          </form>

          {/* Interactive selector for inspecting all 4 invitation token states */}
          <div className="pt-4 border-t border-[#EFEFEB] space-y-2.5">
            <p className="text-xs font-medium text-[#575752]">
              Demo Token State Inspector (click any state to verify):
            </p>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              role="group"
              aria-label="Demo invitation tokens"
            >
              {DEMO_TOKEN_PRESETS.map((preset) => {
                const isSelected = activeToken.toUpperCase() === preset.token;
                return (
                  <button
                    key={preset.token}
                    type="button"
                    data-control={`INVITE-PRESET-${preset.token}`}
                    onClick={() => navigate(`/contributors/invite/${preset.token}`)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-md text-xs font-medium border transition-colors flex items-center justify-between gap-2 whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#111111] text-[#F7F7F5] border-[#111111]'
                        : 'bg-[#FAF9F7] text-[#111111] border-[#E3E3DD] hover:border-[#111111]'
                    }`}
                  >
                    <span>{preset.label}</span>
                    <span className="font-mono opacity-80">{preset.token}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* TOKEN EVALUATION RESULT */}
        {loading ? (
          <SkeletonBlock className="h-44" />
        ) : lookupError ? (
          <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#B91C1C]">
            {lookupError}
          </div>
        ) : !activeToken ? (
          <section className="rounded-xl border border-[#E3E3DD] bg-[#FAF9F7] p-6 space-y-2">
            <h2 className="font-display text-lg font-bold text-[#111111]">
              Ready to verify your invite link
            </h2>
            <p className="text-sm text-[#575752]">
              Enter your invitation code above or pick one of the demo token presets to inspect
              Valid, Expired, Revoked, and Usage Limit Reached flows.
            </p>
          </section>
        ) : evaluation ? (
          <section
            className={`rounded-2xl border p-6 sm:p-8 space-y-5 ${
              evaluation.status === 'valid'
                ? 'border-[#BBF7D0] bg-white'
                : 'border-[#E3E3DD] bg-white'
            }`}
            aria-live="polite"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEFEB] pb-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">{renderStatusIcon()}</div>
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[#575752]">
                    Status: <strong className="text-[#111111]">{evaluation.label}</strong> · Token{' '}
                    <span className="text-[#111111]">{activeToken.toUpperCase()}</span>
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#111111]">
                    {evaluation.headline}
                  </h2>
                  <p className="text-sm text-[#575752] leading-relaxed">{evaluation.explanation}</p>
                </div>
              </div>
            </div>

            {invitation && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div>
                  <dt className="text-[#787872]">Invited By</dt>
                  <dd className="mt-0.5 font-medium text-[#111111]">{invitation.invitedBy}</dd>
                </div>
                <div>
                  <dt className="text-[#787872]">District Focus</dt>
                  <dd className="mt-0.5 font-medium text-[#111111]">{invitation.districtFocus}</dd>
                </div>
                <div>
                  <dt className="text-[#787872]">Expires On</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-[#111111]">
                    {invitation.expiresAt.slice(0, 10)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#787872]">Seat Usage</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-[#111111]">
                    {invitation.usedCount} / {invitation.maxUses} claimed
                  </dd>
                </div>
              </dl>
            )}

            {/* Non-registrable recovery actions */}
            {!evaluation.canRegister && !completedProfile && (
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to="/contributors#contributor-apply"
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27]"
                >
                  Apply via Public Form
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/contributors/invite/SAIGON-SCOUT-2026')}
                >
                  Inspect Valid Token Flow
                </Button>
              </div>
            )}

            {/* Registration Completed Confirmation */}
            {completedProfile && (
              <div
                className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-6 space-y-4"
                role="status"
              >
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[#166534]">
                    Demo Contributor Session Activated
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#14532D]">
                    Welcome to the Saigon Scout Network, {completedProfile.displayName}
                  </h3>
                  <p className="text-sm text-[#166534]">
                    Handle <span className="font-mono">@{completedProfile.username}</span> is ready
                    for <strong>{completedProfile.campaignTitle}</strong> (
                    {completedProfile.districtFocus}). This prototype session is stored locally for
                    UI preview only.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    to="/contributor/dashboard"
                    data-control="INVITE-OPEN-DASHBOARD"
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27]"
                  >
                    Open Contributor Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/contributor/tasks"
                    className="min-h-[44px] inline-flex items-center px-4 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium hover:bg-[#FAF9F7]"
                  >
                    Browse Assigned Tasks
                  </Link>
                </div>
              </div>
            )}

            {/* REGISTRATION FORM (ONLY WHEN VALID) */}
            {evaluation.canRegister && !completedProfile && (
              <form
                onSubmit={handleRegister}
                className="pt-4 border-t border-[#EFEFEB] space-y-5"
                noValidate
              >
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                  <strong>Demo Mode Onboarding:</strong> Completing registration creates a local
                  preview contributor profile and increments the demo token counter. No real
                  authentication credentials or passwords are stored.
                </div>

                <div className="space-y-1">
                  <h3 className="font-display text-xl font-bold text-[#111111]">
                    Complete Contributor Registration
                  </h3>
                  <p className="text-xs text-[#575752]">
                    All fields are validated before activating your demo contributor workspace.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="inv-reg-displayname"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Display Name <span className="text-[#C83E2B]">*</span>
                    </label>
                    <input
                      id="inv-reg-displayname"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Minh Khanh"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                    {fieldErrors.displayName && (
                      <p className="text-xs text-[#B91C1C]">{fieldErrors.displayName}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="inv-reg-username"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Username <span className="text-[#C83E2B]">*</span>
                    </label>
                    <input
                      id="inv-reg-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. khanh.scout"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white font-mono text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                    {fieldErrors.username && (
                      <p className="text-xs text-[#B91C1C]">{fieldErrors.username}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="inv-reg-email" className="block text-xs font-medium text-[#111111]">
                    Email Address <span className="text-[#C83E2B]">*</span>
                  </label>
                  <input
                    id="inv-reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="scout@localfit.vn"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-[#B91C1C]">{fieldErrors.email}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="inv-reg-password"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Password <span className="text-[#C83E2B]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="inv-reg-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#575752] hover:text-[#111111]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-xs text-[#B91C1C]">{fieldErrors.password}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="inv-reg-confirm"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Confirm Password <span className="text-[#C83E2B]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="inv-reg-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#575752] hover:text-[#111111]"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && (
                      <p className="text-xs text-[#B91C1C]">{fieldErrors.confirmPassword}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-start gap-2.5 text-sm text-[#575752] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => setAcceptTerms(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[#D8D8D1] accent-[#111111]"
                    />
                    <span>
                      I accept the LOCALFIT Contributor Code of Conduct, independent moderation
                      policy, and Demo Mode onboarding terms.
                    </span>
                  </label>
                  {fieldErrors.acceptTerms && (
                    <p className="text-xs text-[#B91C1C]">{fieldErrors.acceptTerms}</p>
                  )}
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    loading={submitting}
                    data-control="INVITE-COMPLETE-REGISTRATION"
                  >
                    Accept Invitation &amp; Activate Contributor Portal
                  </Button>
                </div>
              </form>
            )}
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
