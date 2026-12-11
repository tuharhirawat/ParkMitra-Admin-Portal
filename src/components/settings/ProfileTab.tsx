import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Laptop,
  Moon,
  Save,
  Sun,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import {
  useAdminProfile,
  useChangeAdminPassword,
  useUpdateAdminProfile,
} from '../../hooks/useAdminSettings';
import { PALETTE_OPTIONS, THEME_OPTIONS } from '../../utils/theme';
import {
  formatSettingsErrorMessage,
  getRoleLabel,
  validatePasswordChangeInput,
  validateProfileName,
} from '../../utils/settings';
import { ConfirmDialog } from '../ConfirmDialog';
import { Avatar } from '../common/Avatar';
import { ErrorState } from '../common/ErrorState';
import { Skeleton } from '../common/Skeletons';
import { StatusIndicator } from '../common/StatusIndicator';

interface ProfileTabProps {
  onToast: (message: string) => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({ onToast }) => {
  const { currentUser, setCurrentUser, theme, setTheme, palette, setPalette } =
    useAdmin();

  const profileQuery = useAdminProfile();
  const updateProfile = useUpdateAdminProfile();
  const changePassword = useChangeAdminPassword();

  // Profile state
  const [fullName, setFullName] = useState('');
  const [profileTouched, setProfileTouched] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [confirmProfileOpen, setConfirmProfileOpen] = useState(false);

  // Password state (never persisted or logged)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwTouched, setPwTouched] = useState<Record<string, boolean>>({});
  const [pwServerError, setPwServerError] = useState<string | null>(null);
  const [confirmPwOpen, setConfirmPwOpen] = useState(false);

  const fullNameId = useId();
  const fullNameErrId = useId();
  const emailId = useId();
  const mobileId = useId();
  const curPwId = useId();
  const curPwErrId = useId();
  const newPwId = useId();
  const newPwErrId = useId();
  const confPwId = useId();
  const confPwErrId = useId();

  useEffect(() => {
    if (!profileQuery.data) return;
    setFullName(profileQuery.data.fullName || '');
    setProfileTouched(false);
    setProfileError(null);
  }, [profileQuery.data]);

  const nameValidationError = useMemo(
    () => validateProfileName(fullName),
    [fullName]
  );

  const isProfileDirty = Boolean(
    profileQuery.data &&
      fullName.trim() !== (profileQuery.data.fullName || '').trim()
  );

  const passwordErrors = useMemo(
    () =>
      validatePasswordChangeInput({
        currentPassword,
        newPassword,
        confirmPassword,
      }),
    [currentPassword, newPassword, confirmPassword]
  );

  const isPasswordValid = Object.keys(passwordErrors).length === 0;

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileTouched(true);
    setProfileError(null);
    if (nameValidationError || !isProfileDirty) return;
    setConfirmProfileOpen(true);
  };

  const handleConfirmProfileSave = async () => {
    setProfileError(null);
    const trimmedName = fullName.trim();
    try {
      const updated = await updateProfile.mutateAsync(trimmedName);
      if (currentUser) {
        setCurrentUser({
          ...currentUser,
          fullName: updated.fullName,
          name: updated.fullName,
        });
      }
      onToast('Profile name updated successfully.');
    } catch (err) {
      setProfileError(
        formatSettingsErrorMessage(err, 'Failed to update profile name.')
      );
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPwTouched({
      currentPassword: true,
      newPassword: true,
      confirmPassword: true,
    });
    setPwServerError(null);
    if (!isPasswordValid) return;
    setConfirmPwOpen(true);
  };

  const handleConfirmPasswordSave = async () => {
    setPwServerError(null);
    try {
      await changePassword.mutateAsync({
        currentPassword,
        newPassword,
      });
      // Clear password fields immediately after success; never store or display raw response
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPw(false);
      setShowNewPw(false);
      setShowConfirmPw(false);
      setPwTouched({});
      onToast('Password changed successfully.');
    } catch (err) {
      setPwServerError(
        formatSettingsErrorMessage(err, 'Failed to change password.')
      );
    }
  };

  if (profileQuery.isPending && !profileQuery.data) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading profile">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
          <div className="p-6 pm-card space-y-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-11 w-full rounded-[14px]" />
            <Skeleton className="h-11 w-full rounded-[14px]" />
            <Skeleton className="h-11 w-full rounded-[14px]" />
          </div>
          <div className="p-6 pm-card space-y-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-11 w-full rounded-[14px]" />
            <Skeleton className="h-11 w-full rounded-[14px]" />
            <Skeleton className="h-11 w-full rounded-[14px]" />
          </div>
        </div>
      </div>
    );
  }

  if (profileQuery.isError && !profileQuery.data) {
    return (
      <ErrorState
        title="Unable to Load Profile"
        message={formatSettingsErrorMessage(
          profileQuery.error,
          'Could not load your administrator profile.'
        )}
        onRetry={() => profileQuery.refetch()}
      />
    );
  }

  const profile = profileQuery.data!;

  return (
    <div className="space-y-6">
      {/* Appearance Settings Card (Theme Mode & 4-Quadrant Colour Palette Switcher) */}
      <section
        aria-labelledby="appearance-heading"
        className="p-6 pm-card space-y-6"
      >
        <div>
          <h2 id="appearance-heading" className="type-section-title text-[var(--text)]">
            Appearance
          </h2>
          <p className="type-body text-[var(--text-muted)] mt-0.5">
            Applies straight away, on this device.
          </p>
        </div>

        {/* Theme Mode Row */}
        <div className="pt-6 border-t border-[var(--hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="type-body font-semibold text-[var(--text)]">Theme</div>
            <p className="type-meta text-[var(--text-muted)] mt-0.5">
              Dark reduces eye strain in low-light rooms.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Theme mode"
            className="pm-tabs-track no-scrollbar self-start sm:self-auto shrink-0"
          >
            {THEME_OPTIONS.map((opt) => {
              const isActive = theme === opt.value;
              const Icon = opt.value === 'light' ? Sun : opt.value === 'dark' ? Moon : Laptop;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setTheme(opt.value)}
                  className={`pm-tab !min-h-[40px] ${isActive ? 'pm-tab--active' : ''}`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Colour Palette Row */}
        <div className="pt-6 border-t border-[var(--hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-md">
            <div className="type-body font-semibold text-[var(--text)]">Colour</div>
            <p className="type-meta text-[var(--text-muted)] mt-0.5">
              Soft sage glass by default. Status colours keep their meaning in every palette.
            </p>
          </div>

          <div
            role="group"
            aria-label="Colour palette"
            className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5 w-full lg:w-auto shrink-0"
          >
            {PALETTE_OPTIONS.map((opt) => {
              const isSelected = palette === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setPalette(opt.id)}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-[18px] border flex items-center justify-between gap-3 text-left transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[var(--pill-active)] border-transparent outline-2 outline-solid outline-[var(--ink)] -outline-offset-2 text-[var(--text)] shadow-xs'
                      : 'bg-[var(--input)] border-[var(--hairline)] hover:border-[var(--border-strong)] text-[var(--text)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      data-palette-swatch={opt.id}
                      className="w-7 h-7 rounded-lg overflow-hidden grid grid-cols-2 grid-rows-2 border border-[var(--border-strong)] shrink-0"
                    >
                      <span style={{ backgroundColor: opt.swatches[0] }} />
                      <span style={{ backgroundColor: opt.swatches[1] }} />
                      <span style={{ backgroundColor: opt.swatches[2] }} />
                      <span style={{ backgroundColor: opt.swatches[3] }} />
                    </span>
                    <span className="text-xs font-semibold">{opt.label}</span>
                  </div>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-[var(--ink)] text-[var(--on-ink)] flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
        {/* Card: Profile */}
        <form
          onSubmit={handleProfileSubmit}
          noValidate
          className="p-6 pm-card space-y-6"
        >
          <div className="pb-6 border-b border-[var(--hairline)] flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                id={profile.userId}
                name={profile.fullName || profile.email}
                size="drawer"
              />
              <div className="min-w-0">
                <h2 className="type-card-title text-[var(--text)]">Profile</h2>
                <p className="type-meta text-[var(--text-muted)] mt-0.5">
                  Your staff identification and contact details
                </p>
              </div>
            </div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--tint-1)] text-[var(--on-tint-1)] shrink-0">
              {getRoleLabel(profile.role)}
            </span>
          </div>

          {profileError && (
            <div
              role="alert"
              className="p-3 pm-alert-bad text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{profileError}</span>
            </div>
          )}

          <div className="space-y-4 type-meta">
            {/* Full name (editable) */}
            <div className="space-y-1.5">
              <label htmlFor={fullNameId} className="type-label text-[var(--text)] block">
                Full name <span className="text-[var(--bad)]">*</span>
              </label>
              <input
                id={fullNameId}
                type="text"
                maxLength={100}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setProfileTouched(true);
                }}
                onBlur={() => setProfileTouched(true)}
                aria-invalid={Boolean(profileTouched && nameValidationError)}
                aria-describedby={
                  profileTouched && nameValidationError ? fullNameErrId : undefined
                }
                className={`pm-input ${
                  profileTouched && nameValidationError ? 'pm-input--error' : ''
                }`}
              />
              {profileTouched && nameValidationError && (
                <p id={fullNameErrId} className="pm-field-error">
                  {nameValidationError}
                </p>
              )}
            </div>

            {/* Email (read-only) */}
            <div className="space-y-1.5">
              <label htmlFor={emailId} className="type-label text-[var(--text)] block">
                Email
              </label>
              <input
                id={emailId}
                type="email"
                readOnly
                value={profile.email}
                className="pm-input !bg-[var(--surface-2)] !text-[var(--text-muted)] cursor-default"
              />
            </div>

            {/* Mobile (read-only) + phoneVerified indicator */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label htmlFor={mobileId} className="type-label text-[var(--text)]">
                  Mobile
                </label>
                {profile.phoneVerified ? (
                  <StatusIndicator label="Phone verified" tone="ok" className="!text-xs" />
                ) : (
                  <StatusIndicator label="Phone not verified" tone="warn" className="!text-xs" />
                )}
              </div>
              <input
                id={mobileId}
                type="text"
                readOnly
                value={profile.mobileNumber || 'Not provided'}
                className="pm-input !bg-[var(--surface-2)] font-mono !text-[var(--text-muted)] cursor-default"
              />
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                To change your email or phone number, use the ParkMitra app (phone changes need verification).
              </p>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={
                !isProfileDirty ||
                Boolean(nameValidationError) ||
                updateProfile.isPending
              }
              className="pm-btn-primary"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{updateProfile.isPending ? 'Saving...' : 'Save profile'}</span>
            </button>
          </div>
        </form>

        {/* Card: Password */}
        <form
          onSubmit={handlePasswordSubmit}
          noValidate
          className="p-6 pm-card space-y-6"
        >
          <div className="pb-6 border-b border-[var(--hairline)]">
            <h2 className="type-card-title text-[var(--text)]">Password</h2>
            <p className="type-meta text-[var(--text-muted)] mt-0.5">
              This is your ParkMitra account password. It also applies to the ParkMitra customer app.
            </p>
          </div>

          {pwServerError && (
            <div
              role="alert"
              className="p-3 pm-alert-bad text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{pwServerError}</span>
            </div>
          )}

          <div className="space-y-4 type-meta">
            {/* Current password */}
            <div className="space-y-1.5">
              <label htmlFor={curPwId} className="type-label text-[var(--text)] block">
                Current password <span className="text-[var(--bad)]">*</span>
              </label>
              <div className="relative">
                <input
                  id={curPwId}
                  type={showCurrentPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPwTouched((p) => ({ ...p, currentPassword: true }));
                  }}
                  onBlur={() => setPwTouched((p) => ({ ...p, currentPassword: true }))}
                  aria-invalid={Boolean(
                    pwTouched.currentPassword && passwordErrors.currentPassword
                  )}
                  aria-describedby={
                    pwTouched.currentPassword && passwordErrors.currentPassword
                      ? curPwErrId
                      : undefined
                  }
                  className={`pm-input !pr-12 ${
                    pwTouched.currentPassword && passwordErrors.currentPassword
                      ? 'pm-input--error'
                      : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((v) => !v)}
                  aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                  className="w-11 h-11 flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer rounded-full"
                >
                  {showCurrentPw ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {pwTouched.currentPassword && passwordErrors.currentPassword && (
                <p id={curPwErrId} className="pm-field-error">
                  {passwordErrors.currentPassword}
                </p>
              )}
            </div>

            {/* New password */}
            <div className="space-y-1.5">
              <label htmlFor={newPwId} className="type-label text-[var(--text)] block">
                New password <span className="text-[var(--bad)]">*</span>
              </label>
              <div className="relative">
                <input
                  id={newPwId}
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPwTouched((p) => ({ ...p, newPassword: true }));
                  }}
                  onBlur={() => setPwTouched((p) => ({ ...p, newPassword: true }))}
                  aria-invalid={Boolean(pwTouched.newPassword && passwordErrors.newPassword)}
                  aria-describedby={
                    pwTouched.newPassword && passwordErrors.newPassword
                      ? newPwErrId
                      : undefined
                  }
                  className={`pm-input !pr-12 ${
                    pwTouched.newPassword && passwordErrors.newPassword ? 'pm-input--error' : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                  className="w-11 h-11 flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer rounded-full"
                >
                  {showNewPw ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                8 to 72 characters with a letter and a number
              </p>
              {pwTouched.newPassword && passwordErrors.newPassword && (
                <p id={newPwErrId} className="pm-field-error">
                  {passwordErrors.newPassword}
                </p>
              )}
            </div>

            {/* Confirm new password */}
            <div className="space-y-1.5">
              <label htmlFor={confPwId} className="type-label text-[var(--text)] block">
                Confirm new password <span className="text-[var(--bad)]">*</span>
              </label>
              <div className="relative">
                <input
                  id={confPwId}
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setPwTouched((p) => ({ ...p, confirmPassword: true }));
                  }}
                  onBlur={() => setPwTouched((p) => ({ ...p, confirmPassword: true }))}
                  aria-invalid={Boolean(
                    pwTouched.confirmPassword && passwordErrors.confirmPassword
                  )}
                  aria-describedby={
                    pwTouched.confirmPassword && passwordErrors.confirmPassword
                      ? confPwErrId
                      : undefined
                  }
                  className={`pm-input !pr-12 ${
                    pwTouched.confirmPassword && passwordErrors.confirmPassword
                      ? 'pm-input--error'
                      : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  aria-label={
                    showConfirmPw ? 'Hide confirm password' : 'Show confirm password'
                  }
                  className="w-11 h-11 flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer rounded-full"
                >
                  {showConfirmPw ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {pwTouched.confirmPassword && passwordErrors.confirmPassword && (
                <p id={confPwErrId} className="pm-field-error">
                  {passwordErrors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={changePassword.isPending}
              className="pm-btn-secondary"
            >
              {changePassword.isPending ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </div>

      {/* ConfirmDialog for Profile Save */}
      <ConfirmDialog
        isOpen={confirmProfileOpen}
        onClose={() => {
          if (!updateProfile.isPending) setConfirmProfileOpen(false);
        }}
        onConfirm={handleConfirmProfileSave}
        title="Save profile changes?"
        consequence="Your updated full name will be shown across the ParkMitra Admin Portal."
        confirmText="Save profile"
        variant="primary"
        isLoading={updateProfile.isPending}
        summaryRows={[
          { label: 'Previous name', value: profile.fullName },
          { label: 'New name', value: fullName.trim() },
        ]}
      />

      {/* ConfirmDialog for Password Change */}
      <ConfirmDialog
        isOpen={confirmPwOpen}
        onClose={() => {
          if (!changePassword.isPending) setConfirmPwOpen(false);
        }}
        onConfirm={handleConfirmPasswordSave}
        title="Update your password?"
        consequence="This changes your ParkMitra account password for both the Admin Portal and the customer app."
        confirmText="Update password"
        variant="primary"
        isLoading={changePassword.isPending}
      />
    </div>
  );
};
