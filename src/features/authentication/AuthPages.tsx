import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Compass,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  MapPin,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { FormField, Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Primitives';
import { useToast } from '../../components/ui/Toast';
import { useAppState } from '../../hooks/useAppState';
import {
  evaluatePasswordStrength,
  extractFieldErrors,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  sanitizeUsernameInput,
} from '../../lib/authProfileEngine';
import { getSupabaseClient, getSupabaseConnectionStatus } from '../../lib/supabase';
import type { UserRoleName } from '../../types/domain';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    demoSimulationAllowed,
    supabaseConfigured,
    signInDemo,
    registerDemo,
    signInAccount,
    registerAccount,
    setDemoRole,
    signOutDemo,
  } = useAppState();
  const { pushToast } = useToast();
  const supaStatus = getSupabaseConnectionStatus();

  const returnTo = (location.state as { from?: string } | null)?.from || '/profile';

  // Login & shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(false);

  // Register-only fields
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Validation & submission state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSent, setForgotSent] = useState(false);

  // Reset form validation when switching between /login and /register
  useEffect(() => {
    setFieldErrors({});
    setFormError(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, [mode]);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const sanitizedHandlePreview = useMemo(() => sanitizeUsernameInput(username), [username]);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (formError) setFormError(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = loginSchema.safeParse({
      email,
      password,
      rememberSession,
    });

    if (!parsed.success) {
      const errs = extractFieldErrors(parsed.error);
      setFieldErrors(errs);
      setFormError('Check the highlighted fields and try again.');
      const firstKey = Object.keys(errs)[0];
      if (firstKey === 'email') document.getElementById('auth-email')?.focus();
      if (firstKey === 'password') document.getElementById('auth-password')?.focus();
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      if (supabaseConfigured) {
        const result = await signInAccount(parsed.data.email, parsed.data.password);
        if (result.error || !result.user) {
          throw new Error(result.error ?? 'Unable to sign in right now.');
        }
        pushToast('Signed in to your LOCALFIT account', 'success');
      } else {
        pushToast(
          parsed.data.rememberSession
            ? 'Demo preview session started (remembered on this browser — not real authentication)'
            : 'Demo preview session started for this tab (not real authentication)',
          'neutral'
        );
        signInDemo(parsed.data.email, 'user', parsed.data.rememberSession);
      }

      navigate(returnTo);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse({
      displayName,
      username,
      email,
      password,
      confirmPassword,
      termsAccepted,
    });

    if (!parsed.success) {
      const errs = extractFieldErrors(parsed.error);
      setFieldErrors(errs);
      setFormError('Please fix the highlighted fields to finish creating your account.');
      const focusOrder: Array<[string, string]> = [
        ['displayName', 'reg-display-name'],
        ['username', 'reg-username'],
        ['email', 'reg-email'],
        ['password', 'reg-password'],
        ['confirmPassword', 'reg-confirm-password'],
        ['termsAccepted', 'reg-terms'],
      ];
      for (const [field, id] of focusOrder) {
        if (errs[field]) {
          document.getElementById(id)?.focus();
          break;
        }
      }
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      if (supabaseConfigured) {
        const result = await registerAccount({
          displayName: parsed.data.displayName,
          username: parsed.data.username,
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (result.error) throw new Error(result.error);
        if (result.needsEmailConfirmation || !result.user) {
          pushToast('Registration submitted. Check your inbox to verify your email.', 'success');
          navigate('/login');
          return;
        }
        pushToast('Your LOCALFIT account is ready', 'success');
      } else {
        pushToast(
          `Demo preview profile created for @${parsed.data.username} (local preview only — not real authentication)`,
          'neutral'
        );
        registerDemo({
          displayName: parsed.data.displayName,
          username: parsed.data.username,
          email: parsed.data.email,
          rememberSession: true,
        });
      }

      navigate('/profile');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create account right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    const parsed = forgotPasswordSchema.safeParse({ email: forgotEmail });
    if (!parsed.success) {
      setForgotError(parsed.error.issues[0]?.message ?? 'Enter a valid email address.');
      document.getElementById('forgot-email-input')?.focus();
      return;
    }
    if (supabaseConfigured) {
      const supabase = getSupabaseClient();
      const { error } = supabase
        ? await supabase.auth.resetPasswordForEmail(parsed.data.email)
        : { error: new Error('Supabase is not configured.') };
      if (error) {
        setForgotError(error.message);
        return;
      }
    }
    setForgotSent(true);
    pushToast(
      supaStatus.configured
        ? `Password reset link requested for ${parsed.data.email}`
        : 'Demo Mode notice: password reset emails are not sent until production Auth is enabled',
      'neutral'
    );
  };

  const quickSwitch = (role: UserRoleName, dest: string) => {
    const allowed = setDemoRole(role);
    if (!allowed) {
      pushToast('Demo role switching is disabled in production.', 'error');
      return;
    }
    pushToast(`Development demo session switched to ${role.replace('_', ' ')}`, 'neutral');
    navigate(dest);
  };

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto py-4 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* LEFT COLUMN: Editorial Onboarding & Guest-First Promise */}
          <section className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-medium text-[#C83E2B]">
                {mode === 'login' ? 'LOCALFIT Member Access' : 'Join LOCALFIT Saigon'}
              </p>
              <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111111] text-balance">
                {mode === 'login'
                  ? 'Pick up your Saigon shopping lists'
                  : 'Create your Ho Chi Minh City fashion profile'}
              </h1>
              <p className="mt-3 text-sm text-[#575752] leading-relaxed">
                {mode === 'login'
                  ? 'Sign in to manage personal collections, profile preferences, and community check-in history.'
                  : 'Keep your favorite District 1 vintage lofts, weekend thrift lists, and neighborhood field notes in one place.'}
              </p>
            </div>

            {/* Guest-First UX Rule Guarantee */}
            <div className="rounded-xl border border-[#E3E3DD] bg-white p-5 space-y-3">
              <div className="flex items-start gap-2.5">
                <Compass className="h-4 w-4 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-bold text-[#111111]">
                    No account needed to explore
                  </h2>
                  <p className="mt-1 text-xs text-[#575752] leading-relaxed">
                    Public shop discovery, interactive HCMC map browsing, VND price bands, and
                    device-local bookmarks work freely without signing in.
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#EFEFEB] flex flex-wrap gap-4 text-xs font-medium">
                <Link
                  to="/discover"
                  className="inline-flex items-center gap-1 text-[#111111] hover:text-[#C83E2B] transition-colors"
                >
                  Browse directory
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/map"
                  className="inline-flex items-center gap-1 text-[#111111] hover:text-[#C83E2B] transition-colors"
                >
                  Open Saigon map
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* What an account unlocks */}
            <div className="space-y-2.5 text-xs text-[#575752]">
              <p className="font-medium text-[#111111]">What an account enables:</p>
              <ul className="space-y-2">
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Custom display name, @username, bio, and explorer badges</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Privacy, notification, location, and VND display preferences</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Contributor submissions, edit suggestions, and shop owner claims</span>
                </li>
              </ul>
            </div>
          </section>

          {/* RIGHT COLUMN: Auth Form + Explicit Demo Disclosure */}
          <section className="lg:col-span-7 space-y-5">
            {/* Explicit Demo Mode Honesty Notice */}
            {!supaStatus.configured && (
              <div
                data-testid="demo-auth-notice"
                className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-3.5 flex items-start gap-3 text-xs text-[#9A3412]"
              >
                <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-semibold">Demo Mode — Local UI Preview Only</p>
                  <p className="leading-relaxed">
                    This form validates all inputs and creates a local preview session so you can
                    test profile flows. It does <strong>not</strong> perform real password
                    authentication or store credentials on a server.
                  </p>
                </div>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 flex items-start gap-2.5 text-xs text-[#991B1B]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Please check your details</p>
                  <p className="mt-0.5">{formError}</p>
                </div>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' ? (
              <form
                onSubmit={handleLoginSubmit}
                noValidate
                data-section="login-form"
                className="bg-white border border-[#E3E3DD] rounded-xl p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFEFEB]">
                  <h2 className="font-display text-xl font-bold text-[#111111]">Sign in</h2>
                  <span className="text-xs text-[#787872]">
                    {supaStatus.configured ? 'Supabase Auth' : 'Demo Preview'}
                  </span>
                </div>

                <FormField
                  id="auth-email"
                  label="Email"
                  error={fieldErrors.email}
                  required
                >
                  <Input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    placeholder="linh.pham@localfit.vn"
                    hasError={Boolean(fieldErrors.email)}
                  />
                </FormField>

                <FormField
                  id="auth-password"
                  label="Password"
                  hint="Minimum 8 characters"
                  error={fieldErrors.password}
                  required
                >
                  <div className="relative">
                    <Input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError('password');
                      }}
                      placeholder="Enter your password"
                      hasError={Boolean(fieldErrors.password)}
                      className="pr-24"
                    />
                    <button
                      type="button"
                      data-control="AUTH-TOGGLE-PASSWORD"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] px-2.5 rounded text-xs font-medium text-[#575752] hover:text-[#111111] hover:bg-[#F3F3EE] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {showPassword ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Show
                        </>
                      )}
                    </button>
                  </div>
                </FormField>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label
                    htmlFor="auth-remember"
                    className="inline-flex items-center gap-2 text-xs text-[#111111] cursor-pointer select-none min-h-[36px]"
                  >
                    <input
                      id="auth-remember"
                      data-control="AUTH-REMEMBER-SESSION"
                      type="checkbox"
                      checked={rememberSession}
                      onChange={(e) => setRememberSession(e.target.checked)}
                      className="h-4 w-4 rounded border-[#D8D8D1] accent-[#111111] cursor-pointer"
                    />
                    <span>Remember session on this browser</span>
                  </label>

                  <button
                    type="button"
                    data-control="AUTH-FORGOT-PASSWORD"
                    onClick={() => {
                      setForgotEmail(email);
                      setForgotError(null);
                      setForgotSent(false);
                      setForgotOpen(true);
                    }}
                    className="min-h-[36px] text-xs font-medium text-[#575752] hover:text-[#C83E2B] underline underline-offset-4 cursor-pointer transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>

                <Button
                  type="submit"
                  data-control="AUTH-SIGN-IN"
                  loading={loading}
                  className="w-full"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  {supaStatus.configured ? 'Sign in' : 'Sign in (Demo Preview)'}
                </Button>

                <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                  <span>New to LOCALFIT?</span>
                  <Link
                    to="/register"
                    data-control="AUTH-CREATE-ACCOUNT"
                    className="font-medium text-[#111111] hover:text-[#C83E2B] underline underline-offset-4 inline-flex items-center gap-1"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Create account
                  </Link>
                </div>
              </form>
            ) : (
              /* REGISTER FORM */
              <form
                onSubmit={handleRegisterSubmit}
                noValidate
                data-section="register-form"
                className="bg-white border border-[#E3E3DD] rounded-xl p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFEFEB]">
                  <h2 className="font-display text-xl font-bold text-[#111111]">Create account</h2>
                  <span className="text-xs text-[#787872]">
                    {supaStatus.configured ? 'Supabase Auth' : 'Demo Preview'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    id="reg-display-name"
                    label="Display name"
                    error={fieldErrors.displayName}
                    required
                  >
                    <Input
                      id="reg-display-name"
                      name="displayName"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        clearFieldError('displayName');
                      }}
                      placeholder="e.g. Minh Thu"
                      hasError={Boolean(fieldErrors.displayName)}
                    />
                  </FormField>

                  <FormField
                    id="reg-username"
                    label="Username"
                    hint={
                      sanitizedHandlePreview
                        ? `Profile handle: @${sanitizedHandlePreview}`
                        : '3–24 lowercase letters, numbers, . _ -'
                    }
                    error={fieldErrors.username}
                    required
                  >
                    <Input
                      id="reg-username"
                      name="username"
                      autoComplete="username"
                      spellCheck={false}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        clearFieldError('username');
                      }}
                      placeholder="minhthu.d1"
                      hasError={Boolean(fieldErrors.username)}
                    />
                  </FormField>
                </div>

                <FormField
                  id="reg-email"
                  label="Email"
                  error={fieldErrors.email}
                  required
                >
                  <Input
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    placeholder="you@example.com"
                    hasError={Boolean(fieldErrors.email)}
                  />
                </FormField>

                <FormField
                  id="reg-password"
                  label="Password"
                  hint="At least 8 characters with at least one letter and one number"
                  error={fieldErrors.password}
                  required
                >
                  <div className="relative">
                    <Input
                      id="reg-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError('password');
                      }}
                      placeholder="Create a password"
                      hasError={Boolean(fieldErrors.password)}
                      className="pr-24"
                    />
                    <button
                      type="button"
                      data-control="REG-TOGGLE-PASSWORD"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] px-2.5 rounded text-xs font-medium text-[#575752] hover:text-[#111111] hover:bg-[#F3F3EE] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {showPassword ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Show
                        </>
                      )}
                    </button>
                  </div>

                  {/* Live Password Strength Indicator */}
                  {password.length > 0 && (
                    <div className="mt-2 space-y-1.5" aria-live="polite">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#575752]">Password strength</span>
                        <span
                          className={`font-medium ${
                            strength.score >= 3 ? 'text-[#166534]' : 'text-[#9A3412]'
                          }`}
                        >
                          {strength.label}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((bar) => (
                          <div
                            key={bar}
                            className={`h-1.5 rounded-full transition-colors ${
                              bar <= strength.score
                                ? strength.score >= 3
                                  ? 'bg-[#166534]'
                                  : 'bg-[#C83E2B]'
                                : 'bg-[#EFEFEB]'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#575752]">
                        <span className={strength.checks.minLength ? 'text-[#166534]' : ''}>
                          {strength.checks.minLength ? '✓' : '·'} 8+ chars
                        </span>
                        <span className={strength.checks.hasLetter ? 'text-[#166534]' : ''}>
                          {strength.checks.hasLetter ? '✓' : '·'} Letter
                        </span>
                        <span className={strength.checks.hasNumber ? 'text-[#166534]' : ''}>
                          {strength.checks.hasNumber ? '✓' : '·'} Number
                        </span>
                      </div>
                    </div>
                  )}
                </FormField>

                <FormField
                  id="reg-confirm-password"
                  label="Confirm password"
                  error={fieldErrors.confirmPassword}
                  required
                >
                  <div className="relative">
                    <Input
                      id="reg-confirm-password"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                      placeholder="Re-enter your password"
                      hasError={Boolean(fieldErrors.confirmPassword)}
                      className="pr-24"
                    />
                    <button
                      type="button"
                      data-control="REG-TOGGLE-CONFIRM-PASSWORD"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      aria-pressed={showConfirmPassword}
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] px-2.5 rounded text-xs font-medium text-[#575752] hover:text-[#111111] hover:bg-[#F3F3EE] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {showConfirmPassword ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Show
                        </>
                      )}
                    </button>
                  </div>
                </FormField>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-terms"
                    className="flex items-start gap-2.5 text-xs text-[#111111] cursor-pointer select-none"
                  >
                    <input
                      id="reg-terms"
                      data-control="REG-TERMS-CHECKBOX"
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => {
                        setTermsAccepted(e.target.checked);
                        clearFieldError('termsAccepted');
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-[#D8D8D1] accent-[#111111] cursor-pointer shrink-0"
                    />
                    <span className="leading-relaxed text-[#575752]">
                      I agree to the LOCALFIT{' '}
                      <Link
                        to="/terms"
                        className="text-[#111111] font-medium underline underline-offset-4 hover:text-[#C83E2B]"
                      >
                        Terms of Service
                      </Link>{' '}
                      and{' '}
                      <Link
                        to="/privacy"
                        className="text-[#111111] font-medium underline underline-offset-4 hover:text-[#C83E2B]"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                  {fieldErrors.termsAccepted && (
                    <p role="alert" className="text-xs text-[#C83E2B] font-medium pl-6">
                      {fieldErrors.termsAccepted}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  data-control="AUTH-REGISTER-SUBMIT"
                  loading={loading}
                  className="w-full"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {supaStatus.configured ? 'Create account' : 'Create Demo Profile'}
                </Button>

                <div className="pt-3 border-t border-[#EFEFEB] flex flex-wrap items-center justify-between gap-2 text-xs text-[#575752]">
                  <span>Already have an account?</span>
                  <Link
                    to="/login"
                    className="font-medium text-[#111111] hover:text-[#C83E2B] underline underline-offset-4"
                  >
                    Sign in
                  </Link>
                </div>
              </form>
            )}

            {/* DEVELOPMENT-ONLY DEMO ROLE SWITCHER — strictly gated & clearly marked */}
            {demoSimulationAllowed && (
              <section
                data-section="dev-demo-switcher"
                className="bg-[#FAF9F7] border border-dashed border-[#D8D8D1] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#9A3412]" aria-hidden="true" />
                      Development Tool — Demo Role Switcher
                    </p>
                    <p className="mt-0.5 text-xs text-[#575752]">
                      For local UI testing only (not real authentication). Active preview:{' '}
                      <strong className="text-[#111111]">{user.displayName}</strong> (
                      {user.role.replace('_', ' ')})
                    </p>
                  </div>
                  {user.role !== 'guest' && (
                    <button
                      type="button"
                      onClick={() => {
                        signOutDemo();
                        pushToast('Returned to Guest Explorer session', 'neutral');
                      }}
                      className="text-xs font-medium text-[#C83E2B] hover:underline cursor-pointer"
                    >
                      Reset to Guest
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => quickSwitch('user', '/profile')}
                  >
                    Shopper
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => quickSwitch('contributor', '/contributor/dashboard')}
                  >
                    Contributor
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => quickSwitch('shop_owner', '/business/dashboard')}
                  >
                    Shop Owner
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => quickSwitch('admin', '/admin')}
                  >
                    Admin
                  </Button>
                </div>
              </section>
            )}
          </section>
        </div>
      </div>

      {/* FORGOT PASSWORD MODAL */}
      <Modal
        open={forgotOpen}
        title="Reset password"
        onClose={() => setForgotOpen(false)}
      >
        {forgotSent ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-[#E3E3DD] bg-[#FAF9F7] p-4 space-y-2 text-xs text-[#575752]">
              <p className="font-semibold text-[#111111] flex items-center gap-1.5">
                <KeyRound className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                {supaStatus.configured
                  ? 'Reset instructions requested'
                  : 'Demo Mode — No Email Dispatched'}
              </p>
              <p className="leading-relaxed">
                {supaStatus.configured
                  ? `If an account exists for ${forgotEmail}, a recovery link has been sent to that inbox.`
                  : `LOCALFIT is currently running in Demo Mode. Recovery email for "${forgotEmail}" was validated locally, and real password reset delivery will activate once production Auth is connected.`}
              </p>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setForgotOpen(false)}>
                Back to sign in
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
            <p className="text-xs text-[#575752] leading-relaxed">
              Enter the email address associated with your account.{' '}
              {!supaStatus.configured &&
                'In Demo Mode, this validates the recovery flow locally without sending emails.'}
            </p>
            <FormField
              id="forgot-email-input"
              label="Account email"
              error={forgotError ?? undefined}
              required
            >
              <Input
                id="forgot-email-input"
                type="email"
                value={forgotEmail}
                onChange={(e) => {
                  setForgotEmail(e.target.value);
                  if (forgotError) setForgotError(null);
                }}
                placeholder="you@example.com"
                hasError={Boolean(forgotError)}
              />
            </FormField>
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setForgotOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Send reset link
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
