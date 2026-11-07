import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Sliders,
  Building,
  Users as UsersIcon,
  User as UserIcon,
  Lock,
  Save,
  UserPlus,
  AlertCircle,
  X,
  Info,
  Search,
  Trash2,
  Check,
  ChevronDown,
  History,
  CheckCircle2,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { AdminRole, AssignableAdminRole, User } from '../types';
import { locationsService } from '../services/locationsService';
import { IndianState, IndianCity } from '../data/locations';
import { ConfirmDialog } from './ConfirmDialog';

// Zod Validation Schemas
const pricingSchema = z.object({
  defaultCommissionPercent: z
    .number()
    .min(0, 'Minimum 0%')
    .max(100, 'Maximum 100%')
    .refine(
      (val) => Number((Math.round(val * 100) / 100).toFixed(2)) === val,
      'Maximum 2 decimal places allowed'
    ),
  gstPercent: z
    .number()
    .min(0, 'Minimum 0%')
    .max(28, 'Maximum 28%'),
});

const companySchema = z.object({
  legalName: z.string().min(3, 'Legal name must be at least 3 characters'),
  cin: z.string().regex(/^U[0-9]{5}[A-Z]{2}[0-9]{4}PTC[0-9]{6}$/, 'Must be a valid 21-digit Indian CIN format'),
  gstin: z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Must be a valid 15-character GSTIN format'),
  address: z.string().min(5, 'Registered address required'),
  state: z.string().min(1, 'Please select a state'),
  city: z.string().min(1, 'Please select a city'),
  pincode: z.string().regex(/^[0-9]{6}$/, 'Must be a valid 6-digit Indian PIN code'),
  supportEmail: z.string().email('Valid support email required'),
  supportPhone: z.string().min(8, 'Support phone required'),
  website: z.string().url('Must be a valid URL'),
});

const profileSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid work email required'),
  phone: z.string().optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Must contain at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type PricingFormData = z.infer<typeof pricingSchema>;
type CompanyFormData = z.infer<typeof companySchema>;
type ProfileFormData = z.infer<typeof profileSchema>;
type PasswordFormData = z.infer<typeof passwordSchema>;

export const SettingsView: React.FC = () => {
  const {
    pricingSettings,
    updatePricingSettings,
    commissionHistory,
    companyDetails,
    updateCompanyDetails,
    teamMembers,
    addTeamMember,
    updateTeamMemberRole,
    removeTeamMember,
    currentUser,
    users,
  } = useAdmin();

  const [activeTab, setActiveTab] = useState<'pricing' | 'company' | 'team' | 'profile'>('pricing');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Locations state
  // TODO(API): align with customer portal locations endpoint
  const [allStates, setAllStates] = useState<IndianState[]>([]);
  const [availableCities, setAvailableCities] = useState<IndianCity[]>([]);

  // Searchable comboboxes state for State & City
  const [stateSearch, setStateSearch] = useState('');
  const [isStateDropdownOpen, setIsStateDropdownOpen] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [isCityDropdownOpen, setIsCityDropdownOpen] = useState(false);

  const stateComboboxRef = useRef<HTMLDivElement>(null);
  const cityComboboxRef = useRef<HTMLDivElement>(null);

  // Pricing Confirmation Dialog state
  const [showPricingConfirm, setShowPricingConfirm] = useState(false);
  const [pendingPricingData, setPendingPricingData] = useState<PricingFormData | null>(null);

  // Add Admin Modal State
  const [addAdminModalOpen, setAddAdminModalOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedRole, setSelectedRole] = useState<AssignableAdminRole>('operations');
  const [isSubmittingAdmin, setIsSubmittingAdmin] = useState(false);
  const [addAdminError, setAddAdminError] = useState<string | null>(null);

  // Remove Admin Dialog State
  const [memberToRemove, setMemberToRemove] = useState<{ id: string; name: string } | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Load Indian states from locationsService
  useEffect(() => {
    locationsService.getStates().then(setAllStates);
  }, []);

  // Debounce user search input by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(userSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [userSearch]);

  // Click outside listener for comboboxes
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (stateComboboxRef.current && !stateComboboxRef.current.contains(e.target as Node)) {
        setIsStateDropdownOpen(false);
      }
      if (cityComboboxRef.current && !cityComboboxRef.current.contains(e.target as Node)) {
        setIsCityDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search existing ParkMitra users (minimum 3 characters before search runs)
  const searchResults = useMemo(() => {
    if (debouncedSearch.trim().length < 3) return [];
    const q = debouncedSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.mobile.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
    );
  }, [debouncedSearch, users]);

  // 1. Pricing Form (Commission & GST only - refund tiers and overstay removed)
  const {
    register: registerPricing,
    handleSubmit: handlePricingSubmit,
    formState: { isDirty: isPricingDirty, isSubmitting: isPricingSubmitting, errors: pricingErrors },
    reset: resetPricing,
  } = useForm<PricingFormData>({
    resolver: zodResolver(pricingSchema),
    defaultValues: {
      defaultCommissionPercent: pricingSettings.defaultCommissionPercent,
      gstPercent: pricingSettings.gstPercent,
    },
  });

  const onPricingValid = (data: PricingFormData) => {
    setPendingPricingData(data);
    setShowPricingConfirm(true);
  };

  const executePricingSubmit = async () => {
    if (!pendingPricingData) return;
    // TODO(API): the server must snapshot the commission on each booking.
    await updatePricingSettings({
      defaultCommissionPercent: pendingPricingData.defaultCommissionPercent,
      gstPercent: pendingPricingData.gstPercent,
    });
    resetPricing(pendingPricingData);
    setShowPricingConfirm(false);
    showToast('Platform commission and GST settings updated successfully');
  };

  // 2. Company Details Form
  const {
    register: registerCompany,
    handleSubmit: handleCompanySubmit,
    formState: { isDirty: isCompanyDirty, isSubmitting: isCompanySubmitting, errors: companyErrors },
    reset: resetCompany,
    setValue: setCompanyValue,
    watch: watchCompany,
  } = useForm<CompanyFormData>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      legalName: companyDetails.legalName,
      cin: companyDetails.cin,
      gstin: companyDetails.gstin,
      address: companyDetails.address,
      city: companyDetails.city,
      state: companyDetails.state,
      pincode: companyDetails.pincode,
      supportEmail: companyDetails.supportEmail,
      supportPhone: companyDetails.supportPhone,
      website: companyDetails.website,
    },
  });

  const selectedStateValue = watchCompany('state');
  const selectedCityValue = watchCompany('city');

  // Load cities whenever state changes
  useEffect(() => {
    if (selectedStateValue) {
      locationsService.getCities(selectedStateValue).then((cities) => {
        setAvailableCities(cities);
      });
    } else {
      setAvailableCities([]);
    }
  }, [selectedStateValue]);

  const onCompanySubmit = async (data: CompanyFormData) => {
    await updateCompanyDetails(data);
    resetCompany(data);
    showToast('Official company legal details updated successfully');
  };

  // 3. Profile Form
  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    formState: { isDirty: isProfileDirty, isSubmitting: isProfileSubmitting },
    reset: resetProfile,
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: currentUser?.fullName || currentUser?.name || 'Kunal Verma',
      email: currentUser?.email || 'admin@parkmitra.in',
      phone: currentUser?.mobileNumber || currentUser?.phone || '+91 98765 00001',
    },
  });

  const onProfileSubmit = async (data: ProfileFormData) => {
    await new Promise((r) => setTimeout(r, 200));
    resetProfile(data);
    showToast('Profile information saved');
  };

  // 4. Password Form
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    formState: { errors: passwordErrors },
    reset: resetPassword,
  } = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
  });

  const onPasswordSubmit = async () => {
    await new Promise((r) => setTimeout(r, 300));
    resetPassword();
    showToast('Password changed successfully');
  };

  // Add Admin Submit Handler
  const handleAddAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) {
      setAddAdminError('Please search and select an existing ParkMitra user.');
      return;
    }
    setAddAdminError(null);
    setIsSubmittingAdmin(true);

    try {
      await addTeamMember({
        userId: selectedUser.id,
        role: selectedRole,
      });
      setAddAdminModalOpen(false);
      setSelectedUser(null);
      setUserSearch('');
      showToast(`Admin access granted to ${selectedUser.name} as ${selectedRole}`);
    } catch (err: any) {
      setAddAdminError(err?.message || 'Failed to add administrator.');
    } finally {
      setIsSubmittingAdmin(false);
    }
  };

  // Update Role Handler
  const handleRoleChange = async (userId: string, newRole: AssignableAdminRole) => {
    try {
      await updateTeamMemberRole(userId, newRole);
      showToast(`Role updated to ${newRole}`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update role');
    }
  };

  // Remove Admin Handler
  const handleRemoveConfirm = async () => {
    if (!memberToRemove) return;
    try {
      await removeTeamMember(memberToRemove.id);
      showToast(`Admin access removed for ${memberToRemove.name}`);
      setMemberToRemove(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to remove admin');
    }
  };

  const getRoleBadge = (role: AdminRole | null) => {
    switch (role) {
      case 'superadmin':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)]">
            <Lock className="w-3 h-3 text-[var(--accent-text)]" />
            <span>Super Admin</span>
          </span>
        );
      case 'admin':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]">
            Admin
          </span>
        );
      case 'operations':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)]">
            Operations
          </span>
        );
      case 'fieldofficer':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]">
            Field Officer
          </span>
        );
      case 'finance':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--border)]">
            Finance
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)] capitalize">
            {role || 'Staff'}
          </span>
        );
    }
  };

  // Filtered states for searchable combobox
  const filteredStates = useMemo(() => {
    const q = stateSearch.toLowerCase().trim();
    if (!q) return allStates;
    return allStates.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [allStates, stateSearch]);

  // Filtered cities for searchable combobox
  const filteredCities = useMemo(() => {
    const q = citySearch.toLowerCase().trim();
    if (!q) return availableCities;
    return availableCities.filter((c) => c.name.toLowerCase().includes(q));
  }, [availableCities, citySearch]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] px-4 py-3 rounded-lg shadow-xl animate-in slide-in-from-top-2 duration-200 text-sm">
          <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-x-auto text-xs font-medium no-scrollbar">
        <button
          onClick={() => setActiveTab('pricing')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'pricing'
              ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)] shadow-xs font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Pricing & Commission</span>
          {isPricingDirty && (
            <span className="w-2 h-2 rounded-full bg-amber-400" title="Unsaved changes" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('company')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'company'
              ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)] shadow-xs font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
          }`}
        >
          <Building className="w-3.5 h-3.5" />
          <span>Company & Invoices</span>
          {isCompanyDirty && (
            <span className="w-2 h-2 rounded-full bg-amber-400" title="Unsaved changes" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('team')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'team'
              ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)] shadow-xs font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
          }`}
        >
          <UsersIcon className="w-3.5 h-3.5" />
          <span>Admin Team & Roles</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--surface-2)] text-[var(--text-muted)]">
            {teamMembers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'profile'
              ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)] shadow-xs font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
          }`}
        >
          <UserIcon className="w-3.5 h-3.5" />
          <span>My Profile & Security</span>
          {isProfileDirty && (
            <span className="w-2 h-2 rounded-full bg-amber-400" title="Unsaved changes" />
          )}
        </button>
      </div>

      {/* Tab 1: Pricing Rules Form */}
      {activeTab === 'pricing' && (
        <form onSubmit={handlePricingSubmit(onPricingValid)} className="space-y-6">
          <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]">
              <div>
                <h2 className="text-sm font-bold text-[var(--text)]">Platform Fee & Tax Commission Rules</h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Governs all fee calculations across bookings, receipts, and host payouts.
                </p>
              </div>
              {isPricingDirty && (
                <span className="px-2 py-1 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[11px] font-semibold">
                  Unsaved Changes
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              {/* Default Commission % Numeric Input (0-100, up to 2 decimal places) */}
              <div className="space-y-2">
                <label htmlFor="commission-rate" className="font-semibold text-[var(--text)] block">
                  Default Platform Commission Rate (%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="commission-rate"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    {...registerPricing('defaultCommissionPercent', { valueAsNumber: true })}
                    className="w-36 h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                  />
                  <span className="text-[var(--text-subtle)] font-mono text-sm">%</span>
                </div>
                {pricingErrors.defaultCommissionPercent && (
                  <p className="text-xs text-rose-500">{pricingErrors.defaultCommissionPercent.message}</p>
                )}
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Applies to new bookings only. Existing bookings keep the commission they were created with.
                </p>
              </div>

              {/* GST % Input */}
              <div className="space-y-2">
                <label htmlFor="gst-rate" className="font-semibold text-[var(--text)] block">
                  Intermediary Service Tax (GST on Convenience)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="gst-rate"
                    type="number"
                    min="0"
                    max="28"
                    {...registerPricing('gstPercent', { valueAsNumber: true })}
                    className="w-36 h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                  />
                  <span className="text-[var(--text-subtle)] font-mono text-sm">% Standard GST</span>
                </div>
                {pricingErrors.gstPercent && (
                  <p className="text-xs text-rose-500">{pricingErrors.gstPercent.message}</p>
                )}
                <p className="text-[11px] text-[var(--text-muted)]">
                  Statutory GST levied strictly on ParkMitra platform service commission fee.
                </p>
              </div>
            </div>

            {/* Commission History List */}
            <div className="pt-4 border-t border-[var(--border)] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
                <History className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                <span>Commission Change History</span>
              </div>
              <div className="rounded-lg border border-[var(--border)] overflow-hidden bg-[var(--surface-2)]">
                {commissionHistory.length === 0 ? (
                  <div className="p-4 text-xs text-[var(--text-muted)] text-center">
                    No commission changes recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {commissionHistory.map((rec) => (
                      <div
                        key={rec.id}
                        className="p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-[var(--text)]">
                              {rec.oldValue}% → {rec.newValue}%
                            </span>
                            {rec.reason && (
                              <span className="text-[11px] text-[var(--text-muted)]">
                                • {rec.reason}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-subtle)]">
                            Changed by: {rec.changedBy}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono text-[var(--text-subtle)] shrink-0">
                          {new Date(rec.timestamp).toLocaleString([], {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isPricingSubmitting || !isPricingDirty}
              className="px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-40"
            >
              <Save className="w-4 h-4" />
              <span>Save Pricing & Commission</span>
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Company Details Form (Searchable State and City Comboboxes) */}
      {activeTab === 'company' && (
        <form onSubmit={handleCompanySubmit(onCompanySubmit)} className="space-y-6">
          <div className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]">
              <div>
                <h2 className="text-sm font-bold text-[var(--text)]">Official Business Entity Details</h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Rendered on printed tax invoices, monthly revenue statements, and platform receipts.
                </p>
              </div>
              {isCompanyDirty && (
                <span className="px-2 py-1 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[11px] font-semibold">
                  Unsaved Changes
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5 md:col-span-2">
                <label className="font-semibold text-[var(--text)] block">Registered Legal Entity Name</label>
                <input
                  type="text"
                  {...registerCompany('legalName')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
                {companyErrors.legalName && (
                  <p className="text-xs text-rose-500">{companyErrors.legalName.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--text)] block">Corporate Identity Number (CIN)</label>
                <input
                  type="text"
                  {...registerCompany('cin')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] uppercase"
                />
                {companyErrors.cin && (
                  <p className="text-xs text-rose-500">{companyErrors.cin.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--text)] block">Goods and Services Tax ID (GSTIN)</label>
                <input
                  type="text"
                  {...registerCompany('gstin')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] uppercase"
                />
                {companyErrors.gstin && (
                  <p className="text-xs text-rose-500">{companyErrors.gstin.message}</p>
                )}
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="font-semibold text-[var(--text)] block">Registered Office Address</label>
                <input
                  type="text"
                  {...registerCompany('address')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
                {companyErrors.address && (
                  <p className="text-xs text-rose-500">{companyErrors.address.message}</p>
                )}
              </div>

              {/* State: Searchable Combobox */}
              <div className="space-y-1.5 relative" ref={stateComboboxRef}>
                <label className="font-semibold text-[var(--text)] block">State / Union Territory</label>
                <div className="relative">
                  <div
                    onClick={() => setIsStateDropdownOpen((prev) => !prev)}
                    className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] flex items-center justify-between cursor-pointer focus-within:border-[var(--focus-ring)]"
                  >
                    <span className={selectedStateValue ? 'text-[var(--text)] font-medium' : 'text-[var(--text-subtle)]'}>
                      {selectedStateValue || 'Select Indian State / UT'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                  </div>

                  {isStateDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-[var(--surface)] border border-[var(--border)] rounded-lg shadow-xl overflow-hidden max-h-56 flex flex-col">
                      <div className="p-2 border-b border-[var(--border)] bg-[var(--surface-2)]">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={stateSearch}
                            onChange={(e) => setStateSearch(e.target.value)}
                            placeholder="Search state or code..."
                            className="w-full pl-8 pr-2 py-1.5 text-xs bg-[var(--bg)] border border-[var(--border)] rounded text-[var(--text)] focus:outline-none"
                            autoFocus
                          />
                        </div>
                      </div>
                      <div className="overflow-y-auto divide-y divide-[var(--border)]">
                        {filteredStates.map((s) => (
                          <div
                            key={s.code}
                            onClick={() => {
                              setCompanyValue('state', s.name, { shouldDirty: true });
                              setCompanyValue('city', '', { shouldDirty: true });
                              setStateSearch('');
                              setIsStateDropdownOpen(false);
                            }}
                            className={`p-2.5 text-xs hover:bg-[var(--surface-2)] cursor-pointer flex items-center justify-between ${
                              selectedStateValue === s.name ? 'bg-[var(--accent-subtle)] font-semibold' : ''
                            }`}
                          >
                            <span>{s.name}</span>
                            <span className="font-mono text-[10px] text-[var(--text-subtle)]">{s.code}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {companyErrors.state && (
                  <p className="text-xs text-rose-500">{companyErrors.state.message}</p>
                )}
              </div>

              {/* City: Searchable Combobox (Disabled until state is chosen, filtered to state) */}
              <div className="space-y-1.5 relative" ref={cityComboboxRef}>
                <label className="font-semibold text-[var(--text)] block">City</label>
                <div className="relative">
                  <div
                    onClick={() => {
                      if (selectedStateValue) {
                        setIsCityDropdownOpen((prev) => !prev);
                      }
                    }}
                    className={`w-full h-10 px-3 rounded-lg border border-[var(--border)] text-xs flex items-center justify-between ${
                      !selectedStateValue
                        ? 'opacity-50 cursor-not-allowed bg-[var(--surface-2)] text-[var(--text-subtle)]'
                        : 'bg-[var(--surface-2)] text-[var(--text)] cursor-pointer'
                    }`}
                  >
                    <span className={selectedCityValue ? 'text-[var(--text)] font-medium' : 'text-[var(--text-subtle)]'}>
                      {!selectedStateValue
                        ? 'Select state first'
                        : selectedCityValue || 'Select City'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                  </div>

                  {isCityDropdownOpen && selectedStateValue && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-[var(--surface)] border border-[var(--border)] rounded-lg shadow-xl overflow-hidden max-h-56 flex flex-col">
                      <div className="p-2 border-b border-[var(--border)] bg-[var(--surface-2)]">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={citySearch}
                            onChange={(e) => setCitySearch(e.target.value)}
                            placeholder={`Search city in ${selectedStateValue}...`}
                            className="w-full pl-8 pr-2 py-1.5 text-xs bg-[var(--bg)] border border-[var(--border)] rounded text-[var(--text)] focus:outline-none"
                            autoFocus
                          />
                        </div>
                      </div>
                      <div className="overflow-y-auto divide-y divide-[var(--border)]">
                        {filteredCities.length === 0 ? (
                          <div className="p-3 text-center text-[var(--text-muted)] text-xs">
                            No cities matching search.
                          </div>
                        ) : (
                          filteredCities.map((c) => (
                            <div
                              key={c.id}
                              onClick={() => {
                                setCompanyValue('city', c.name, { shouldDirty: true });
                                setCitySearch('');
                                setIsCityDropdownOpen(false);
                              }}
                              className={`p-2.5 text-xs hover:bg-[var(--surface-2)] cursor-pointer flex items-center justify-between ${
                                selectedCityValue === c.name ? 'bg-[var(--accent-subtle)] font-semibold' : ''
                              }`}
                            >
                              <span>{c.name}</span>
                              {selectedCityValue === c.name && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {companyErrors.city && (
                  <p className="text-xs text-rose-500">{companyErrors.city.message}</p>
                )}
              </div>

              {/* Postal PIN Code (Validated as 6 digits) */}
              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--text)] block">Postal PIN Code (6 digits)</label>
                <input
                  type="text"
                  maxLength={6}
                  {...registerCompany('pincode')}
                  placeholder="e.g. 560034"
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
                {companyErrors.pincode && (
                  <p className="text-xs text-rose-500">{companyErrors.pincode.message}</p>
                )}
              </div>

              {/* Support Email */}
              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--text)] block">Customer Support Email</label>
                <input
                  type="email"
                  {...registerCompany('supportEmail')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
                {companyErrors.supportEmail && (
                  <p className="text-xs text-rose-500">{companyErrors.supportEmail.message}</p>
                )}
              </div>

              {/* Support Phone */}
              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--text)] block">Support Helpline Phone</label>
                <input
                  type="text"
                  {...registerCompany('supportPhone')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
                {companyErrors.supportPhone && (
                  <p className="text-xs text-rose-500">{companyErrors.supportPhone.message}</p>
                )}
              </div>

              {/* Website */}
              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--text)] block">Official Portal URL</label>
                <input
                  type="url"
                  {...registerCompany('website')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-mono text-xs text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
                {companyErrors.website && (
                  <p className="text-xs text-rose-500">{companyErrors.website.message}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isCompanySubmitting || !isCompanyDirty}
              className="px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-40"
            >
              <Save className="w-4 h-4" />
              <span>Save Company Details</span>
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: Admin Team & Roles */}
      {activeTab === 'team' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[var(--text)]">Administrative Team Roster</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Assign administrative roles to existing ParkMitra users. Super Admin role is permanent and locked.
              </p>
            </div>
            <button
              onClick={() => {
                setAddAdminModalOpen(true);
                setUserSearch('');
                setSelectedUser(null);
                setAddAdminError(null);
              }}
              className="px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ Add Admin</span>
            </button>
          </div>

          {/* Team Members List */}
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden shadow-xs">
            {teamMembers.map((member) => {
              const memberId = member.userId || member.id || '';
              const memberName = member.fullName || member.name || 'Admin';
              const isSuperAdmin = member.role === 'superadmin' || (member.role as any) === 'super_admin';

              return (
                <div
                  key={memberId}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--surface-2)] border border-[var(--border-strong)] text-[var(--text)] font-bold flex items-center justify-center text-sm">
                      {memberName.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-[var(--text)]">{memberName}</span>
                        {getRoleBadge(member.role)}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5">{member.title || member.role}</div>
                      <div className="text-[11px] text-[var(--text-subtle)] font-mono">{member.email}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {/* Super Admin Row is Protected & Permanent */}
                    {isSuperAdmin ? (
                      <div
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text)] select-none"
                        title="Permanent root authority · Cannot be changed, deactivated, or transferred"
                      >
                        <Lock className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                        <span>Permanent Root</span>
                      </div>
                    ) : (
                      <>
                        {/* Role Change Selector */}
                        <select
                          value={member.role || ''}
                          onChange={(e) => handleRoleChange(memberId, e.target.value as AssignableAdminRole)}
                          className="text-xs bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] rounded-lg px-2.5 py-1.5 cursor-pointer font-medium focus:outline-none"
                        >
                          <option value="admin">Admin</option>
                          <option value="operations">Operations Lead</option>
                          <option value="fieldofficer">Field Officer</option>
                          <option value="finance">Finance Associate</option>
                          <option value="moderator">Moderator</option>
                          <option value="support">Support</option>
                        </select>

                        {/* Remove Admin Access button */}
                        <button
                          onClick={() => setMemberToRemove({ id: memberId, name: memberName })}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border)] text-[var(--text-muted)] hover:text-rose-500 hover:border-rose-500/30 hover:bg-rose-500/10 transition-colors cursor-pointer flex items-center gap-1"
                          title={`Revoke admin privileges for ${memberName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Role Permissions Matrix Explanation */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-xs space-y-2">
            <div className="font-semibold text-[var(--text)] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
              Role-Based Access Control (RBAC) Governance
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-[var(--text-muted)]">
              <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                <div className="font-bold text-[var(--text)] mb-1 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[var(--accent-text)]" />
                  <span>Super Admin (Permanent)</span>
                </div>
                <p>Root authority. Exclusive access to Design System, full system controls, and staff assignments.</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                <div className="font-bold text-[var(--text)] mb-1">Operations</div>
                <p>Live vehicle bookings, cancellations, rescheduling, user accounts, and banner management.</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                <div className="font-bold text-[var(--text)] mb-1">Field Officer</div>
                <p>Physical site inspections, photographic audit, document KYC, and spot approvals.</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                <div className="font-bold text-[var(--text)] mb-1">Finance</div>
                <p>Gross bookings, tax invoices, host NEFT payouts, GST ledger, and CSV exports.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: My Profile & Password */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Profile Details */}
          <form
            onSubmit={handleProfileSubmit(onProfileSubmit)}
            className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4 shadow-xs"
          >
            <div className="pb-3 border-b border-[var(--border)]">
              <h2 className="text-sm font-bold text-[var(--text)]">Personal Profile</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Your staff identification and contact info</p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-[var(--text)]">Full Name</label>
                <input
                  type="text"
                  {...registerProfile('name')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-[var(--text)]">Work Email</label>
                <input
                  type="email"
                  {...registerProfile('email')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-[var(--text)]">Direct Mobile Phone</label>
                <input
                  type="text"
                  {...registerProfile('phone')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={isProfileSubmitting || !isProfileDirty}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-40"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Profile</span>
              </button>
            </div>
          </form>

          {/* Change Password */}
          <form
            onSubmit={handlePasswordSubmit(onPasswordSubmit)}
            className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-4 shadow-xs"
          >
            <div className="pb-3 border-b border-[var(--border)]">
              <h2 className="text-sm font-bold text-[var(--text)]">Security & Password</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">Update your administrator sign-in password</p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-[var(--text)]">Current Password</label>
                <input
                  type="password"
                  {...registerPassword('currentPassword')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-[var(--text)]">New Password</label>
                <input
                  type="password"
                  {...registerPassword('newPassword')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-[var(--text)]">Confirm New Password</label>
                <input
                  type="password"
                  {...registerPassword('confirmPassword')}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-[var(--text)] text-xs font-semibold transition-colors cursor-pointer"
              >
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Admin Modal */}
      {addAdminModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setAddAdminModalOpen(false)} />
          <div className="relative w-full max-w-lg bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[var(--text-subtle)]" />
                <h3 className="text-base font-bold text-[var(--text)]">Add Administrator</h3>
              </div>
              <button
                onClick={() => setAddAdminModalOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {addAdminError && (
              <div className="p-3 rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/20 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{addAdminError}</span>
              </div>
            )}

            <form onSubmit={handleAddAdminSubmit} className="space-y-4 text-xs">
              {/* Step 1: Search Existing Users */}
              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--text)] block">
                  Search Existing ParkMitra Users (Name, Email, Mobile or ID)
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => {
                      setUserSearch(e.target.value);
                      if (selectedUser) setSelectedUser(null);
                    }}
                    placeholder="Type at least 3 characters to search users..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)]"
                  />
                </div>

                {userSearch.trim().length > 0 && userSearch.trim().length < 3 && (
                  <p className="text-[11px] text-[var(--text-subtle)]">
                    Type {3 - userSearch.trim().length} more character(s) to search...
                  </p>
                )}

                {/* Search Results Dropdown List */}
                {userSearch.trim().length >= 3 && (
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface-2)] divide-y divide-[var(--border)]">
                    {searchResults.length === 0 ? (
                      <div className="p-3 text-center text-[var(--text-muted)]">
                        No registered ParkMitra users found matching "{userSearch}"
                      </div>
                    ) : (
                      searchResults.map((u) => {
                        const isAlreadyAdmin = teamMembers.some((m) => (m.userId || m.id) === u.id || m.email.toLowerCase() === u.email.toLowerCase());
                        const isSelected = selectedUser?.id === u.id;

                        return (
                          <div
                            key={u.id}
                            onClick={() => {
                              if (!isAlreadyAdmin) {
                                setSelectedUser(u);
                              }
                            }}
                            className={`p-2.5 flex items-center justify-between gap-2 transition-colors ${
                              isAlreadyAdmin
                                ? 'opacity-50 cursor-not-allowed bg-[var(--surface)]'
                                : isSelected
                                ? 'bg-[var(--surface)] border-l-2 border-[var(--accent)] cursor-pointer'
                                : 'hover:bg-[var(--surface)] cursor-pointer'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold text-[var(--text)]">
                                <span>{u.name}</span>
                                <span className="font-mono text-[10px] text-[var(--text-subtle)]">({u.id})</span>
                                {isAlreadyAdmin && (
                                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                                    Already Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)] truncate">{u.email} · {u.mobile}</div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-[var(--accent-text)] shrink-0" />}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Selected User Confirmation */}
              {selectedUser && (
                <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-1">
                  <div className="text-[10px] uppercase font-semibold text-[var(--text-subtle)]">
                    Selected ParkMitra User
                  </div>
                  <div className="font-semibold text-[var(--text)] text-sm">{selectedUser.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)] font-mono">{selectedUser.email} · {selectedUser.city}</div>
                </div>
              )}

              {/* Step 2: Choose Role */}
              <div className="space-y-1.5">
                <label className="font-semibold text-[var(--text)] block">
                  Assign Administrative Role
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as AssignableAdminRole)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] cursor-pointer"
                >
                  <option value="admin">Admin</option>
                  <option value="operations">Operations (Bookings, Reschedules, Banners)</option>
                  <option value="fieldofficer">Field Officer (Spot Verification & KYC)</option>
                  <option value="finance">Finance (Revenue, Payouts, Tax Invoices)</option>
                  <option value="moderator">Moderator</option>
                  <option value="support">Support</option>
                </select>
                <p className="text-[10px] text-[var(--text-subtle)]">
                  Note: Super Admin cannot be created or assigned. Root authority is singular and permanent.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddAdminModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] font-semibold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedUser || isSubmittingAdmin}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-40"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isSubmittingAdmin ? 'Adding...' : 'Add to Admin Team'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ConfirmDialog for Changing Pricing & Commission */}
      <ConfirmDialog
        isOpen={showPricingConfirm}
        onClose={() => setShowPricingConfirm(false)}
        onConfirm={executePricingSubmit}
        title="Update Platform Pricing & Commission?"
        consequence="Applies to new bookings only. Existing bookings keep the commission they were created with."
        confirmText="Save Pricing & Commission"
        variant="primary"
        summaryRows={
          pendingPricingData
            ? [
                {
                  label: 'Default Commission',
                  value: `${pricingSettings.defaultCommissionPercent}% → ${pendingPricingData.defaultCommissionPercent}%`,
                },
                {
                  label: 'GST Rate on Convenience',
                  value: `${pendingPricingData.gstPercent}%`,
                },
              ]
            : undefined
        }
      />

      {/* ConfirmDialog for Revoking Admin Access */}
      <ConfirmDialog
        isOpen={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveConfirm}
        title="Revoke Admin Privileges?"
        consequence={`Are you sure you want to remove admin access for ${memberToRemove?.name}? They will revert to a standard user account.`}
        confirmText="Revoke Admin Access"
        variant="danger"
        summaryRows={
          memberToRemove
            ? [
                { label: 'Administrator', value: memberToRemove.name },
                { label: 'Admin ID', value: memberToRemove.id },
              ]
            : undefined
        }
      />
    </div>
  );
};
