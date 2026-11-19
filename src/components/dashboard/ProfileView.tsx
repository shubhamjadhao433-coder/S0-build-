import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isValidMobile } from '../../lib/validation';
import { ProfileRecord } from '../../types/platform';

interface ProfileViewProps {
  profile: ProfileRecord;
  onSaveProfile: (updates: {
    full_name: string;
    mobile_number: string;
    business_name: string | null;
    city: string | null;
    email_notifications: boolean;
    milestone_updates: boolean;
  }) => Promise<void>;
}

export function ProfileView({ profile, onSaveProfile }: ProfileViewProps) {
  const { updatePassword } = useAuth();

  const [fullName, setFullName] = useState(profile.full_name);
  const [mobile, setMobile] = useState(profile.mobile_number);
  const [businessName, setBusinessName] = useState(profile.business_name || '');
  const [city, setCity] = useState(profile.city || '');
  const [emailNotifications, setEmailNotifications] = useState(profile.email_notifications);
  const [milestoneUpdates, setMilestoneUpdates] = useState(profile.milestone_updates);

  const [errors, setErrors] = useState<{ fullName?: string; mobile?: string }>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Change password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);

  useEffect(() => {
    setFullName(profile.full_name);
    setMobile(profile.mobile_number);
    setBusinessName(profile.business_name || '');
    setCity(profile.city || '');
    setEmailNotifications(profile.email_notifications);
    setMilestoneUpdates(profile.milestone_updates);
  }, [profile]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError(null);

    const nextErrors: { fullName?: string; mobile?: string } = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Full name must be at least 2 characters.';
    }
    if (mobile.trim() && !isValidMobile(mobile)) {
      nextErrors.mobile = 'Enter a valid mobile number.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await onSaveProfile({
        full_name: fullName.trim(),
        mobile_number: mobile.trim(),
        business_name: businessName.trim() || null,
        city: city.trim() || null,
        email_notifications: emailNotifications,
        milestone_updates: milestoneUpdates,
      });
      setSavedNotice(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (event: FormEvent) => {
    event.preventDefault();
    setPwError(null);
    setPwSuccess(false);

    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }

    setPwSaving(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(true);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="pb-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-slate-950">Account Profile</h2>
            <p className="text-xs text-slate-500">
              Manage your contact details and notification preferences.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-violet-700">
            Role: {profile.role}
          </span>
        </div>

        {savedNotice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p>Profile updated in PostgreSQL.</p>
          </div>
        )}

        {saveError && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p>{saveError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                disabled={saving}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setSavedNotice(false);
                  if (errors.fullName) setErrors((p) => ({ ...p, fullName: undefined }));
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
              {errors.fullName && <p className="text-xs text-red-600">{errors.fullName}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-700">
                Email Address (Read-only)
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={profile.email}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-slate-50 text-slate-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-mobile" className="block text-xs font-semibold text-slate-700">
                Mobile Number
              </label>
              <input
                id="prof-mobile"
                type="tel"
                disabled={saving}
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  setSavedNotice(false);
                  if (errors.mobile) setErrors((p) => ({ ...p, mobile: undefined }));
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
              {errors.mobile && <p className="text-xs text-red-600">{errors.mobile}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-business" className="block text-xs font-semibold text-slate-700">
                Business / Company Name
              </label>
              <input
                id="prof-business"
                type="text"
                disabled={saving}
                value={businessName}
                onChange={(e) => {
                  setBusinessName(e.target.value);
                  setSavedNotice(false);
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-city" className="block text-xs font-semibold text-slate-700">
              City / Location
            </label>
            <input
              id="prof-city"
              type="text"
              disabled={saving}
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setSavedNotice(false);
              }}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Notification Preferences</p>
            <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => {
                  setEmailNotifications(e.target.checked);
                  setSavedNotice(false);
                }}
                className="w-4 h-4 rounded border-slate-300 text-violet-600 focus:ring-violet-600"
              />
              <span>Email alerts for new quotations and requirement notes</span>
            </label>
            <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={milestoneUpdates}
                onChange={(e) => {
                  setMilestoneUpdates(e.target.checked);
                  setSavedNotice(false);
                }}
                className="w-4 h-4 rounded border-slate-300 text-violet-600 focus:ring-violet-600"
              />
              <span>Development milestone &amp; QA status summaries</span>
            </label>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saving ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Password Update Section via Supabase Auth */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200">
          <KeyRound className="w-5 h-5 text-violet-700" />
          <div>
            <h3 className="font-display text-lg font-bold text-slate-950">Change Password</h3>
            <p className="text-xs text-slate-500">
              Update your account password directly through Supabase Authentication.
            </p>
          </div>
        </div>

        {pwSuccess && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p>Your password has been updated securely.</p>
          </div>
        )}

        {pwError && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p>{pwError}</p>
          </div>
        )}

        <form onSubmit={handlePasswordChange} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-new-pw" className="block text-xs font-semibold text-slate-700">
                New Password
              </label>
              <div className="relative">
                <input
                  id="prof-new-pw"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  disabled={pwSaving}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPwSuccess(false);
                    if (pwError) setPwError(null);
                  }}
                  placeholder="Min. 8 characters"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800"
                  aria-label={showNewPw ? 'Hide password' : 'Show password'}
                >
                  {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-confirm-pw" className="block text-xs font-semibold text-slate-700">
                Confirm New Password
              </label>
              <input
                id="prof-confirm-pw"
                type={showNewPw ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={pwSaving}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setPwSuccess(false);
                  if (pwError) setPwError(null);
                }}
                placeholder="Repeat new password"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-slate-900 hover:bg-slate-800 transition-colors disabled:opacity-60"
            >
              {pwSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{pwSaving ? 'Updating Password...' : 'Update Password'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
