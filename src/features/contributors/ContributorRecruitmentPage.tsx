import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { EmptyState, SkeletonBlock } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import {
  CONTRIBUTOR_DISTRICTS,
  contributorApplicationSchema,
} from '../../lib/contributorEngine';
import { formatNumber } from '../../lib/formatters';
import { api } from '../../services/api';
import type { Campaign, ContributorApplication } from '../../types/domain';

const RESPONSIBILITIES = [
  {
    index: '01.',
    title: 'Walk Ho Chi Minh City alleys in person',
    body: 'Verify whether upstairs apartment studios, hem thrift rooms, and independent local brand showrooms are actively open before they appear as Verified.',
  },
  {
    index: '02.',
    title: 'Record real VND price bands',
    body: 'Log realistic min–max rack price ranges across key categories (tees, denim, outerwear) so shoppers know what to expect before visiting.',
  },
  {
    index: '03.',
    title: 'Write clear entrance & floor cues',
    body: 'Document staircase directions, motorbike parking tips, and weekday vs. weekend closing times—details generic map apps miss.',
  },
  {
    index: '04.',
    title: 'Submit clean, daylight storefront photos',
    body: 'Capture crisp street-level signage and interior atmosphere shots. Metadata is stripped before upload to protect contributor privacy.',
  },
];

const BENEFITS = [
  {
    index: '01.',
    title: 'Community Points & Verified Scout Badges',
    body: 'Earn non-monetary reputation points for every approved audit, unlocking Saigon Scout badges and priority access to new district mapping sprints.',
  },
  {
    index: '02.',
    title: 'Structured Paid Campaign Tasks (DEMO)',
    body: 'Opt into funded district campaigns with transparent per-task VND rates tracked in a dedicated monetary ledger—audited separately from points.',
  },
  {
    index: '03.',
    title: 'Direct credit on Saigon shopping guides',
    body: 'Your verified discoveries power curated Ho Chi Minh City weekend routes, Hidden Gems lists, and budget thrift directories.',
  },
  {
    index: '04.',
    title: 'Flexible neighborhood schedule',
    body: 'Accept tasks in districts you already visit—District 1, District 3, Phu Nhuan, Binh Thanh, or Thao Dien—at your own pace.',
  },
];

const DEMO_INVITE_LINKS = [
  { token: 'SAIGON-SCOUT-2026', label: 'Valid Token' },
  { token: 'SAIGON-EXPIRED-25', label: 'Expired Token' },
  { token: 'SAIGON-REVOKED-09', label: 'Revoked Token' },
  { token: 'SAIGON-FULL-LIMIT', label: 'Usage Limit Reached' },
];

export function ContributorRecruitmentPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [inviteCode, setInviteCode] = useState('');

  // Application form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedDistricts, setSelectedDistricts] = useState<string[]>(['District 1']);
  const [fashionFocus, setFashionFocus] = useState('');
  const [portfolioOrInstagram, setPortfolioOrInstagram] = useState('');
  const [motivation, setMotivation] = useState('');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedApplication, setSubmittedApplication] =
    useState<ContributorApplication | null>(null);

  useEffect(() => {
    api
      .getContributorOverview()
      .then((res) => setCampaigns(res.campaigns))
      .catch(() => setCampaigns([]))
      .finally(() => setLoadingCampaigns(false));
  }, []);

  const toggleDistrict = (district: string) => {
    setSelectedDistricts((prev) =>
      prev.includes(district) ? prev.filter((d) => d !== district) : [...prev, district]
    );
    setFieldErrors((prev) => {
      if (!prev.districts) return prev;
      const copy = { ...prev };
      delete copy.districts;
      return copy;
    });
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteCode.trim();
    if (!cleaned) {
      navigate('/contributors/invite');
      return;
    }
    navigate(`/contributors/invite/${encodeURIComponent(cleaned)}`);
  };

  const handleApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = contributorApplicationSchema.safeParse({
      fullName,
      email,
      phone,
      districts: selectedDistricts,
      fashionFocus,
      portfolioOrInstagram,
      motivation,
      acceptedPolicy,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      pushToast(parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.', 'error');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await api.submitContributorApplication(parsed.data);
      setSubmittedApplication(res.application);
      pushToast('Contributor application received for Saigon review.', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Unable to submit contributor application.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-12 pb-8">
        {/* 1. MISSION HERO */}
        <section className="rounded-2xl border border-[#E3E3DD] bg-white p-7 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-4">
              <p className="text-xs font-mono text-[#787872]">
                Ho Chi Minh City Field Network · Independent Discovery
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#111111]"
                style={{ textWrap: 'balance' }}
              >
                Map Saigon’s hidden fashion rooms with ground-truth accuracy.
              </h1>
              <p className="text-base text-[#575752] leading-relaxed max-w-2xl">
                Our mission is to make Ho Chi Minh City’s independent vintage archives, alleyway
                thrift lofts, and local designer studios effortless to find—with verified floor
                cues, real VND price ranges, and honest opening hours maintained by local scouts.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <a
                  href="#contributor-apply"
                  data-control="CONTRIB-APPLY-CTA"
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27] transition-colors whitespace-nowrap"
                >
                  Apply to Contribute
                  <ArrowRight className="w-4 h-4" />
                </a>
                <Link
                  to="/contributors/invite"
                  data-control="CONTRIB-INVITE-LINK"
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-[#111111] text-sm font-medium hover:bg-[#FAF9F7] transition-colors whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4 text-[#575752]" />
                  Redeem Invitation Code
                </Link>
                <Link
                  to="/contributor/dashboard"
                  data-control="CONTRIB-PORTAL-LINK"
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium text-[#C83E2B] hover:underline whitespace-nowrap"
                >
                  Open Contributor Portal
                </Link>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-[#EFEFEB] bg-[#FAF9F7] p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-display font-semibold text-[#111111]">
                <Compass className="w-4 h-4 text-[#C83E2B]" />
                Have an Invitation Token?
              </div>
              <p className="text-xs text-[#575752] leading-relaxed">
                Enter an invitation code from LOCALFIT Saigon Ops to unlock direct contributor
                onboarding.
              </p>
              <form onSubmit={handleInviteSubmit} className="space-y-2.5">
                <label htmlFor="recruitment-invite-code" className="sr-only">
                  Invitation token
                </label>
                <input
                  id="recruitment-invite-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="e.g. SAIGON-SCOUT-2026"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white font-mono text-sm text-[#111111] placeholder:text-[#8E8E87] focus:outline-none focus:border-[#111111]"
                />
                <Button type="submit" size="sm" variant="primary" className="w-full">
                  Verify Invitation Code
                </Button>
              </form>
              <div className="pt-2 border-t border-[#E3E3DD] space-y-1.5">
                <p className="text-[11px] font-medium text-[#787872]">
                  Preview invitation states (Demo):
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                  {DEMO_INVITE_LINKS.map((item) => (
                    <Link
                      key={item.token}
                      to={`/contributors/invite/${item.token}`}
                      className="text-[#111111] hover:text-[#C83E2B] underline underline-offset-2 whitespace-nowrap"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. RESPONSIBILITIES & 3. BENEFITS */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="rounded-xl border border-[#E3E3DD] bg-white p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-[#EFEFEB] pb-4">
              <ClipboardCheck className="w-5 h-5 text-[#111111]" />
              <div>
                <h2 className="font-display text-xl font-bold text-[#111111]">
                  Field Responsibilities
                </h2>
                <p className="text-xs text-[#575752]">
                  What keeps LOCALFIT trustworthy across Ho Chi Minh City
                </p>
              </div>
            </div>
            <div className="space-y-4">
              {RESPONSIBILITIES.map((item) => (
                <div key={item.index} className="space-y-1">
                  <h3 className="font-display text-sm font-semibold text-[#111111]">
                    <span className="font-mono text-[#787872] mr-2">{item.index}</span>
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#575752] leading-relaxed pl-8">{item.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E3E3DD] bg-white p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-[#EFEFEB] pb-4">
              <Award className="w-5 h-5 text-[#C83E2B]" />
              <div>
                <h2 className="font-display text-xl font-bold text-[#111111]">
                  Contributor Benefits
                </h2>
                <p className="text-xs text-[#575752]">
                  Recognition, transparent campaign rewards, and local impact
                </p>
              </div>
            </div>
            <div className="space-y-4">
              {BENEFITS.map((item) => (
                <div key={item.index} className="space-y-1">
                  <h3 className="font-display text-sm font-semibold text-[#111111]">
                    <span className="font-mono text-[#787872] mr-2">{item.index}</span>
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#575752] leading-relaxed pl-8">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. REWARD POLICY (SEPARATE DUAL LEDGERS + INDEPENDENT REVIEW) */}
        <section className="rounded-xl border border-[#E3E3DD] bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EFEFEB] pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                Reward Policy &amp; Ledger Separation
              </h2>
              <p className="mt-1 text-sm text-[#575752]">
                LOCALFIT maintains two strictly separate ledgers and enforces independent review on
                every submission.
              </p>
            </div>
            <span className="text-xs font-mono text-[#92400E] whitespace-nowrap">
              Prototype payouts labeled DEMO
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <p className="text-xs font-mono text-[#787872]">01. Points Ledger</p>
              <h3 className="font-display text-base font-bold text-[#111111]">
                Non-Monetary Community Points
              </h3>
              <p className="text-sm text-[#575752] leading-relaxed">
                Awarded for verified check-ins, hours audits, and shop discoveries. Points unlock
                scout badges and ranking—they are never converted to cash or merged into VND
                balances.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-mono text-[#787872]">02. Monetary Reward Ledger (DEMO)</p>
              <h3 className="font-display text-base font-bold text-[#111111]">
                Campaign-Funded Task Payouts
              </h3>
              <p className="text-sm text-[#575752] leading-relaxed">
                Paid campaign tasks track VND amounts through 6 transparent states: Pending,
                Approved, Payable, Paid, Rejected, and Disputed. All prototype figures are marked{' '}
                <strong className="font-mono text-[#111111]">DEMO</strong> (no real bank transfers).
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-mono text-[#787872]">03. Moderation Integrity</p>
              <h3 className="font-display text-base font-bold text-[#111111]">
                Independent Review Guarantee
              </h3>
              <p className="text-sm text-[#575752] leading-relaxed">
                Every task and submission passes through 5 review states (Submitted, Under Review,
                Needs Revision, Approved, Rejected) by an independent moderator—contributors can never
                self-approve.
              </p>
            </div>
          </div>
        </section>

        {/* 5. OPEN CAMPAIGNS */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                Open Saigon Campaigns
              </h2>
              <p className="mt-1 text-sm text-[#575752]">
                Active Ho Chi Minh City mapping sprints accepting verified field tasks.
              </p>
            </div>
            <Link
              to="/contributor/campaigns"
              className="text-sm font-medium text-[#111111] hover:text-[#C83E2B] underline underline-offset-4 whitespace-nowrap"
            >
              View all in Contributor Portal
            </Link>
          </div>

          {loadingCampaigns ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <SkeletonBlock className="h-52" />
              <SkeletonBlock className="h-52" />
            </div>
          ) : campaigns.length === 0 ? (
            <EmptyState
              title="No open campaigns right now"
              description="Submit an application below to be notified when the next Saigon district sprint opens."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {campaigns.map((camp) => {
                const progressPct = Math.min(
                  100,
                  Math.round((camp.approvedSubmissions / Math.max(1, camp.targetSubmissions)) * 100)
                );
                return (
                  <article
                    key={camp.id}
                    className="bg-white border border-[#E3E3DD] rounded-xl p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                        <span className="font-mono text-[#111111]">{camp.code}</span>
                        <span>
                          {camp.district} · Active until {camp.endsAt}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-bold text-[#111111]">{camp.title}</h3>
                      <p className="text-sm text-[#575752] leading-relaxed">{camp.description}</p>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-[#EFEFEB]">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs text-[#575752] font-mono tabular-nums">
                          <span>Campaign progress</span>
                          <span className="text-[#111111]">
                            {camp.approvedSubmissions} / {camp.targetSubmissions} approved (
                            {progressPct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#EFEFEB] overflow-hidden">
                          <div
                            className="h-full bg-[#111111]"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
                        <span className="text-[#166534] font-medium">
                          +{camp.pointsPerApprovedTask} pts (Points)
                        </span>
                        <span className="text-[#111111] font-medium">
                          {formatNumber(camp.rewardVndPerApprovedTask)} VND · DEMO
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <Link
                          to={`/contributor/tasks?campaign=${encodeURIComponent(camp.id)}`}
                          className="text-sm font-medium text-[#111111] hover:text-[#C83E2B] inline-flex items-center gap-1.5"
                        >
                          Inspect Campaign Tasks
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <a
                          href="#contributor-apply"
                          className="text-xs font-medium text-[#575752] hover:text-[#111111] underline"
                        >
                          Apply for this district
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 6. APPLICATION FORM */}
        <section
          id="contributor-apply"
          className="rounded-2xl border border-[#E3E3DD] bg-white p-6 sm:p-8 scroll-mt-24"
        >
          <div className="max-w-3xl space-y-6">
            <div className="border-b border-[#EFEFEB] pb-4">
              <p className="text-xs font-mono text-[#787872]">Open Application · Saigon Field Team</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#111111]">
                Apply to Join the Contributor Network
              </h2>
              <p className="mt-1 text-sm text-[#575752]">
                No invitation code yet? Tell us which districts you explore and how you discover
                local fashion spots.
              </p>
            </div>

            {submittedApplication ? (
              <div
                className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-6 space-y-4"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-bold text-[#14532D]">
                      Application received — {submittedApplication.fullName}
                    </h3>
                    <p className="text-sm text-[#166534]">
                      Reference <span className="font-mono">{submittedApplication.id}</span> logged
                      for {submittedApplication.districts.join(', ')}. Operations reviews new scout
                      applications within 2–3 business days (Demo Mode prototype submission).
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Link
                    to="/contributors/invite/SAIGON-SCOUT-2026"
                    className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-md bg-[#111111] text-[#F7F7F5] text-sm font-medium hover:bg-[#2A2A27]"
                  >
                    Try Demo Invitation Onboarding
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSubmittedApplication(null);
                      setFullName('');
                      setEmail('');
                      setPhone('');
                      setFashionFocus('');
                      setPortfolioOrInstagram('');
                      setMotivation('');
                      setAcceptedPolicy(false);
                    }}
                  >
                    Submit Another Application
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleApplicationSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="apply-fullname"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Full Name <span className="text-[#C83E2B]">*</span>
                    </label>
                    <input
                      id="apply-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={fieldErrors.fullName ? 'apply-fullname-error' : undefined}
                      placeholder="e.g. Tran Gia Huy"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                    {fieldErrors.fullName && (
                      <p id="apply-fullname-error" role="alert" className="text-xs text-[#B91C1C]">
                        {fieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="apply-email"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Email Address <span className="text-[#C83E2B]">*</span>
                    </label>
                    <input
                      id="apply-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'apply-email-error' : undefined}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                    {fieldErrors.email && (
                      <p id="apply-email-error" role="alert" className="text-xs text-[#B91C1C]">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="apply-focus"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Fashion Focus <span className="text-[#C83E2B]">*</span>
                    </label>
                    <input
                      id="apply-focus"
                      type="text"
                      value={fashionFocus}
                      onChange={(e) => setFashionFocus(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.fashionFocus)}
                      aria-describedby={fieldErrors.fashionFocus ? 'apply-focus-error' : undefined}
                      placeholder="e.g. Japanese vintage, under-300k thrift, local linen"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                    {fieldErrors.fashionFocus && (
                      <p id="apply-focus-error" role="alert" className="text-xs text-[#B91C1C]">
                        {fieldErrors.fashionFocus}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="apply-instagram"
                      className="block text-xs font-medium text-[#111111]"
                    >
                      Instagram or Portfolio (Optional)
                    </label>
                    <input
                      id="apply-instagram"
                      type="text"
                      value={portfolioOrInstagram}
                      onChange={(e) => setPortfolioOrInstagram(e.target.value)}
                      placeholder="@saigon.scout"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#111111]">
                    Ho Chi Minh City Districts You Can Cover <span className="text-[#C83E2B]">*</span>
                  </span>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Districts covered">
                    {CONTRIBUTOR_DISTRICTS.map((district) => {
                      const active = selectedDistricts.includes(district);
                      return (
                        <button
                          key={district}
                          type="button"
                          onClick={() => toggleDistrict(district)}
                          aria-pressed={active}
                          className={`min-h-[40px] px-3.5 py-2 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#111111] text-[#F7F7F5] border-[#111111]'
                              : 'bg-white text-[#575752] border-[#D8D8D1] hover:border-[#111111] hover:text-[#111111]'
                          }`}
                        >
                          {district}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.districts && (
                    <p role="alert" className="text-xs text-[#B91C1C]">
                      {fieldErrors.districts}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="apply-phone" className="block text-xs font-medium text-[#111111]">
                    Phone / Zalo (Optional)
                  </label>
                  <input
                    id="apply-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="090x xxx xxx"
                    className="w-full sm:max-w-xs min-h-[44px] px-3.5 py-2 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="apply-motivation"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Why do you want to map local Saigon shops?{' '}
                    <span className="text-[#C83E2B]">*</span>
                  </label>
                  <textarea
                    id="apply-motivation"
                    rows={4}
                    value={motivation}
                    onChange={(e) => setMotivation(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.motivation)}
                    aria-describedby={fieldErrors.motivation ? 'apply-motivation-error' : undefined}
                    placeholder="Share a favorite hidden alleyway boutique or how you verify opening hours and prices…"
                    className="w-full px-3.5 py-2.5 rounded-md border border-[#D8D8D1] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                  {fieldErrors.motivation && (
                    <p id="apply-motivation-error" role="alert" className="text-xs text-[#B91C1C]">
                      {fieldErrors.motivation}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-start gap-2.5 text-sm text-[#575752] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedPolicy}
                      onChange={(e) => setAcceptedPolicy(e.target.checked)}
                      aria-invalid={Boolean(fieldErrors.acceptedPolicy)}
                      aria-describedby={fieldErrors.acceptedPolicy ? 'apply-policy-error' : undefined}
                      className="mt-1 h-4 w-4 rounded border-[#D8D8D1] accent-[#111111]"
                    />
                    <span>
                      I agree to LOCALFIT’s ground-truth verification rules, independent review
                      policy, and separate Points vs. Monetary (DEMO) ledger structure.
                    </span>
                  </label>
                  {fieldErrors.acceptedPolicy && (
                    <p id="apply-policy-error" role="alert" className="text-xs text-[#B91C1C]">
                      {fieldErrors.acceptedPolicy}
                    </p>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFEFEB]">
                  <div className="flex items-center gap-2 text-xs text-[#787872]">
                    <ShieldCheck className="w-4 h-4 text-[#575752]" />
                    <span>Demo Mode application — no external account data is transmitted.</span>
                  </div>
                  <Button
                    type="submit"
                    loading={submitting}
                    data-control="CONTRIB-SUBMIT-APPLICATION"
                  >
                    Submit Application
                  </Button>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
