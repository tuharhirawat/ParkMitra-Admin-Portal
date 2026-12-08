import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Info,
  Save,
  Search,
} from 'lucide-react';
import {
  useAdminCompany,
  useAdminLocationCities,
  useAdminLocationStates,
  useUpdateAdminCompany,
} from '../../hooks/useAdminSettings';
import { UpdateAdminCompanyRequest } from '../../types';
import {
  formatSettingsErrorMessage,
  formatSettingsIstDateTime,
  validateCompanyInput,
} from '../../utils/settings';
import { ConfirmDialog } from '../ConfirmDialog';
import { ErrorState } from '../common/ErrorState';
import { Skeleton } from '../common/Skeletons';

interface CompanyTabProps {
  onToast: (message: string) => void;
}

const EMPTY_COMPANY: UpdateAdminCompanyRequest = {
  legalName: '',
  cin: '',
  gstin: '',
  address: '',
  state: '',
  city: '',
  pincode: '',
  supportEmail: '',
  supportPhone: '',
  website: '',
};

export const CompanyTab: React.FC<CompanyTabProps> = ({ onToast }) => {
  const companyQuery = useAdminCompany();
  const statesQuery = useAdminLocationStates();
  const updateCompany = useUpdateAdminCompany();

  const [form, setForm] = useState<UpdateAdminCompanyRequest>(EMPTY_COMPANY);
  const [initialForm, setInitialForm] = useState<UpdateAdminCompanyRequest>(EMPTY_COMPANY);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Searchable State / City comboboxes
  const [stateSearch, setStateSearch] = useState('');
  const [isStateOpen, setIsStateOpen] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [isCityOpen, setIsCityOpen] = useState(false);

  const stateContainerRef = useRef<HTMLDivElement>(null);
  const cityContainerRef = useRef<HTMLDivElement>(null);
  const stateTriggerRef = useRef<HTMLButtonElement>(null);
  const cityTriggerRef = useRef<HTMLButtonElement>(null);

  const citiesQuery = useAdminLocationCities(form.state);

  // Field IDs for labels & aria-describedby
  const ids = {
    legalName: useId(),
    legalNameErr: useId(),
    cin: useId(),
    cinErr: useId(),
    gstin: useId(),
    gstinErr: useId(),
    address: useId(),
    addressErr: useId(),
    state: useId(),
    stateErr: useId(),
    city: useId(),
    cityErr: useId(),
    pincode: useId(),
    pincodeErr: useId(),
    supportEmail: useId(),
    supportEmailErr: useId(),
    supportPhone: useId(),
    supportPhoneErr: useId(),
    website: useId(),
    websiteErr: useId(),
  };

  useEffect(() => {
    if (!companyQuery.data) return;
    const c = companyQuery.data;
    const loaded: UpdateAdminCompanyRequest = c.isConfigured
      ? {
          legalName: c.legalName || '',
          cin: (c.cin || '').toUpperCase(),
          gstin: (c.gstin || '').toUpperCase(),
          address: c.address || '',
          state: c.state || '',
          city: c.city || '',
          pincode: c.pincode || '',
          supportEmail: c.supportEmail || '',
          supportPhone: c.supportPhone || '',
          website: c.website || '',
        }
      : { ...EMPTY_COMPANY };
    setForm(loaded);
    setInitialForm(loaded);
    setTouched({});
    setSubmitError(null);
  }, [companyQuery.data]);

  // Close combobox popovers on outside click or Esc
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (
        stateContainerRef.current &&
        !stateContainerRef.current.contains(e.target as Node)
      ) {
        setIsStateOpen(false);
      }
      if (
        cityContainerRef.current &&
        !cityContainerRef.current.contains(e.target as Node)
      ) {
        setIsCityOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isStateOpen) {
          setIsStateOpen(false);
          stateTriggerRef.current?.focus();
        }
        if (isCityOpen) {
          setIsCityOpen(false);
          cityTriggerRef.current?.focus();
        }
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isStateOpen, isCityOpen]);

  const statesList = statesQuery.data || [];
  const citiesList = citiesQuery.data || [];

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    if (!q) return statesList;
    return statesList.filter((s) => s.toLowerCase().includes(q));
  }, [statesList, stateSearch]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return citiesList;
    return citiesList.filter((c) => c.toLowerCase().includes(q));
  }, [citiesList, citySearch]);

  const validationErrors = useMemo(() => validateCompanyInput(form), [form]);
  const isDirty = useMemo(
    () =>
      form.legalName !== initialForm.legalName ||
      form.cin !== initialForm.cin ||
      form.gstin !== initialForm.gstin ||
      form.address !== initialForm.address ||
      form.state !== initialForm.state ||
      form.city !== initialForm.city ||
      form.pincode !== initialForm.pincode ||
      form.supportEmail !== initialForm.supportEmail ||
      form.supportPhone !== initialForm.supportPhone ||
      (form.website || '') !== (initialForm.website || ''),
    [form, initialForm]
  );

  const handleFieldChange = (
    field: keyof UpdateAdminCompanyRequest,
    value: string
  ) => {
    const normalized =
      field === 'cin' || field === 'gstin' ? value.toUpperCase() : value;
    setForm((prev) => ({ ...prev, [field]: normalized }));
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleSelectState = (nextState: string) => {
    setForm((prev) => ({
      ...prev,
      state: nextState,
      city: prev.state !== nextState ? '' : prev.city,
    }));
    setTouched((prev) => ({ ...prev, state: true, city: false }));
    setStateSearch('');
    setCitySearch('');
    setIsStateOpen(false);
    stateTriggerRef.current?.focus();
  };

  const handleSelectCity = (nextCity: string) => {
    setForm((prev) => ({ ...prev, city: nextCity }));
    setTouched((prev) => ({ ...prev, city: true }));
    setCitySearch('');
    setIsCityOpen(false);
    cityTriggerRef.current?.focus();
  };

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      legalName: true,
      cin: true,
      gstin: true,
      address: true,
      state: true,
      city: true,
      pincode: true,
      supportEmail: true,
      supportPhone: true,
      website: true,
    });
    setSubmitError(null);
    if (Object.keys(validationErrors).length > 0) return;
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    setSubmitError(null);
    const payload: UpdateAdminCompanyRequest = {
      legalName: form.legalName.trim(),
      cin: form.cin.trim().toUpperCase(),
      gstin: form.gstin.trim().toUpperCase(),
      address: form.address.trim(),
      state: form.state.trim(),
      city: form.city.trim(),
      pincode: form.pincode.trim(),
      supportEmail: form.supportEmail.trim(),
      supportPhone: form.supportPhone.trim(),
      website: form.website && form.website.trim() ? form.website.trim() : null,
    };

    try {
      await updateCompany.mutateAsync(payload);
      onToast('Company details saved.');
    } catch (err) {
      setSubmitError(
        formatSettingsErrorMessage(err, 'Failed to save company details.')
      );
    }
  };

  // First-load skeleton
  if (companyQuery.isPending && !companyQuery.data) {
    return (
      <div
        className="p-6 rounded-2xl liquid-glass border space-y-5"
        aria-busy="true"
        aria-label="Loading company details"
      >
        <Skeleton className="h-5 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-12 md:col-span-2 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 md:col-span-2 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
      </div>
    );
  }

  if (companyQuery.isError && !companyQuery.data) {
    return (
      <ErrorState
        title="Unable to Load Company Details"
        message={formatSettingsErrorMessage(
          companyQuery.error,
          'Could not load company legal and invoice details.'
        )}
        onRetry={() => companyQuery.refetch()}
      />
    );
  }

  const company = companyQuery.data!;

  return (
    <form onSubmit={handleOpenConfirm} noValidate className="space-y-6">
      <div className="p-5 sm:p-6 rounded-2xl liquid-glass border space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--border)]">
          <div>
            <h2 className="type-section-title text-[var(--text)]">
              Official Business Entity Details
            </h2>
            <p className="type-body text-[var(--text-muted)] mt-0.5">
              Rendered on printed tax invoices, monthly revenue statements, and platform receipts.
            </p>
            {company.updatedAt && (
              <p className="type-meta text-[var(--text-subtle)] mt-1">
                Last updated {formatSettingsIstDateTime(company.updatedAt)}
                {company.updatedByName ? ` by ${company.updatedByName}` : ''}
              </p>
            )}
          </div>
          {isDirty && (
            <span className="self-start px-2.5 py-1 rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)] text-[11px] font-semibold">
              Unsaved changes
            </span>
          )}
        </div>

        {!company.isConfigured && (
          <div className="p-3.5 rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)] text-xs flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Company details have not been saved yet.</span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Legal entity name */}
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor={ids.legalName} className="font-semibold text-[var(--text)] block">
              Legal entity name <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id={ids.legalName}
              type="text"
              value={form.legalName}
              onChange={(e) => handleFieldChange('legalName', e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, legalName: true }))}
              aria-invalid={Boolean(touched.legalName && validationErrors.legalName)}
              aria-describedby={
                touched.legalName && validationErrors.legalName ? ids.legalNameErr : undefined
              }
              placeholder="e.g. ParkMitra Urban Mobility Private Limited"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] transition-colors"
            />
            {touched.legalName && validationErrors.legalName && (
              <p id={ids.legalNameErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.legalName}
              </p>
            )}
          </div>

          {/* CIN */}
          <div className="space-y-1.5">
            <label htmlFor={ids.cin} className="font-semibold text-[var(--text)] block">
              CIN <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id={ids.cin}
              type="text"
              maxLength={21}
              value={form.cin}
              onChange={(e) => handleFieldChange('cin', e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, cin: true }))}
              aria-invalid={Boolean(touched.cin && validationErrors.cin)}
              aria-describedby={touched.cin && validationErrors.cin ? ids.cinErr : undefined}
              placeholder="e.g. U63090KA2024PTC184920"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] uppercase placeholder:normal-case transition-colors"
            />
            {touched.cin && validationErrors.cin && (
              <p id={ids.cinErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.cin}
              </p>
            )}
          </div>

          {/* GSTIN */}
          <div className="space-y-1.5">
            <label htmlFor={ids.gstin} className="font-semibold text-[var(--text)] block">
              GSTIN <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id={ids.gstin}
              type="text"
              maxLength={15}
              value={form.gstin}
              onChange={(e) => handleFieldChange('gstin', e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, gstin: true }))}
              aria-invalid={Boolean(touched.gstin && validationErrors.gstin)}
              aria-describedby={
                touched.gstin && validationErrors.gstin ? ids.gstinErr : undefined
              }
              placeholder="e.g. 29AAACP1234M1Z5"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] uppercase placeholder:normal-case transition-colors"
            />
            {touched.gstin && validationErrors.gstin && (
              <p id={ids.gstinErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.gstin}
              </p>
            )}
          </div>

          {/* Registered office address */}
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor={ids.address} className="font-semibold text-[var(--text)] block">
              Registered office address <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id={ids.address}
              type="text"
              value={form.address}
              onChange={(e) => handleFieldChange('address', e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, address: true }))}
              aria-invalid={Boolean(touched.address && validationErrors.address)}
              aria-describedby={
                touched.address && validationErrors.address ? ids.addressErr : undefined
              }
              placeholder="Street, building, and locality"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] transition-colors"
            />
            {touched.address && validationErrors.address && (
              <p id={ids.addressErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.address}
              </p>
            )}
          </div>

          {/* State searchable select */}
          <div className="space-y-1.5 relative" ref={stateContainerRef}>
            <label htmlFor={ids.state} className="font-semibold text-[var(--text)] block">
              State <span className="text-[var(--status-danger)]">*</span>
            </label>
            <div className="relative">
              <button
                ref={stateTriggerRef}
                id={ids.state}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isStateOpen}
                aria-invalid={Boolean(touched.state && validationErrors.state)}
                aria-describedby={
                  touched.state && validationErrors.state ? ids.stateErr : undefined
                }
                onClick={() => setIsStateOpen((prev) => !prev)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] text-sm text-[var(--text)] flex items-center justify-between cursor-pointer focus:outline-none focus:border-[var(--focus-ring)] transition-colors text-left"
              >
                <span className={form.state ? 'text-[var(--text)] font-medium' : 'text-[var(--text-subtle)]'}>
                  {form.state || 'Select state'}
                </span>
                <ChevronDown className="w-4 h-4 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
              </button>

              {isStateOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 glass-popover border rounded-2xl overflow-hidden max-h-60 flex flex-col">
                  <div className="p-2 border-b border-[var(--border)] bg-[var(--glass-bg-subtle)]">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                      <input
                        type="text"
                        value={stateSearch}
                        onChange={(e) => setStateSearch(e.target.value)}
                        placeholder="Search state..."
                        aria-label="Search states"
                        className="w-full pl-8 pr-2 py-2 text-xs bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                        autoFocus
                      />
                    </div>
                  </div>
                  <div role="listbox" aria-label="States" className="overflow-y-auto divide-y divide-[var(--border)]">
                    {statesQuery.isLoading ? (
                      <div className="p-3 text-center text-xs text-[var(--text-muted)]">
                        Loading states...
                      </div>
                    ) : statesQuery.isError ? (
                      <div className="p-3 text-center text-xs text-[var(--status-danger)]">
                        Failed to load states.
                      </div>
                    ) : filteredStates.length === 0 ? (
                      <div className="p-3 text-center text-xs text-[var(--text-muted)]">
                        No matching states.
                      </div>
                    ) : (
                      filteredStates.map((s) => (
                        <button
                          key={s}
                          type="button"
                          role="option"
                          aria-selected={form.state === s}
                          onClick={() => handleSelectState(s)}
                          className={`w-full px-3 py-2.5 text-xs text-left hover:bg-[var(--glass-bg-subtle)] cursor-pointer flex items-center justify-between min-h-[44px] ${
                            form.state === s ? 'bg-[var(--accent-subtle)] font-semibold' : ''
                          }`}
                        >
                          <span>{s}</span>
                          {form.state === s && (
                            <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            {touched.state && validationErrors.state && (
              <p id={ids.stateErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.state}
              </p>
            )}
          </div>

          {/* City searchable select */}
          <div className="space-y-1.5 relative" ref={cityContainerRef}>
            <label htmlFor={ids.city} className="font-semibold text-[var(--text)] block">
              City <span className="text-[var(--status-danger)]">*</span>
            </label>
            <div className="relative">
              <button
                ref={cityTriggerRef}
                id={ids.city}
                type="button"
                disabled={!form.state}
                aria-haspopup="listbox"
                aria-expanded={isCityOpen}
                aria-invalid={Boolean(touched.city && validationErrors.city)}
                aria-describedby={
                  touched.city && validationErrors.city ? ids.cityErr : undefined
                }
                onClick={() => {
                  if (form.state) setIsCityOpen((prev) => !prev);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] text-sm flex items-center justify-between transition-colors text-left focus:outline-none focus:border-[var(--focus-ring)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <span className={form.city ? 'text-[var(--text)] font-medium' : 'text-[var(--text-subtle)]'}>
                  {!form.state ? 'Select state first' : form.city || 'Select city'}
                </span>
                <ChevronDown className="w-4 h-4 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
              </button>

              {isCityOpen && form.state && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 glass-popover border rounded-2xl overflow-hidden max-h-60 flex flex-col">
                  <div className="p-2 border-b border-[var(--border)] bg-[var(--glass-bg-subtle)]">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                      <input
                        type="text"
                        value={citySearch}
                        onChange={(e) => setCitySearch(e.target.value)}
                        placeholder={`Search city in ${form.state}...`}
                        aria-label="Search cities"
                        className="w-full pl-8 pr-2 py-2 text-xs bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                        autoFocus
                      />
                    </div>
                  </div>
                  <div role="listbox" aria-label="Cities" className="overflow-y-auto divide-y divide-[var(--border)]">
                    {citiesQuery.isLoading ? (
                      <div className="p-3 text-center text-xs text-[var(--text-muted)]">
                        Loading cities...
                      </div>
                    ) : citiesQuery.isError ? (
                      <div className="p-3 text-center text-xs text-[var(--status-danger)]">
                        Failed to load cities.
                      </div>
                    ) : filteredCities.length === 0 ? (
                      <div className="p-3 text-center text-xs text-[var(--text-muted)]">
                        No cities matching search.
                      </div>
                    ) : (
                      filteredCities.map((c) => (
                        <button
                          key={c}
                          type="button"
                          role="option"
                          aria-selected={form.city === c}
                          onClick={() => handleSelectCity(c)}
                          className={`w-full px-3 py-2.5 text-xs text-left hover:bg-[var(--glass-bg-subtle)] cursor-pointer flex items-center justify-between min-h-[44px] ${
                            form.city === c ? 'bg-[var(--accent-subtle)] font-semibold' : ''
                          }`}
                        >
                          <span>{c}</span>
                          {form.city === c && (
                            <Check className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            {touched.city && validationErrors.city && (
              <p id={ids.cityErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.city}
              </p>
            )}
          </div>

          {/* PIN code */}
          <div className="space-y-1.5">
            <label htmlFor={ids.pincode} className="font-semibold text-[var(--text)] block">
              PIN code <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id={ids.pincode}
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={form.pincode}
              onChange={(e) => handleFieldChange('pincode', e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, pincode: true }))}
              aria-invalid={Boolean(touched.pincode && validationErrors.pincode)}
              aria-describedby={
                touched.pincode && validationErrors.pincode ? ids.pincodeErr : undefined
              }
              placeholder="e.g. 560034"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] transition-colors"
            />
            {touched.pincode && validationErrors.pincode && (
              <p id={ids.pincodeErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.pincode}
              </p>
            )}
          </div>

          {/* Support email */}
          <div className="space-y-1.5">
            <label htmlFor={ids.supportEmail} className="font-semibold text-[var(--text)] block">
              Support email <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id={ids.supportEmail}
              type="email"
              value={form.supportEmail}
              onChange={(e) => handleFieldChange('supportEmail', e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, supportEmail: true }))}
              aria-invalid={Boolean(touched.supportEmail && validationErrors.supportEmail)}
              aria-describedby={
                touched.supportEmail && validationErrors.supportEmail
                  ? ids.supportEmailErr
                  : undefined
              }
              placeholder="support@parkmitra.in"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] transition-colors"
            />
            {touched.supportEmail && validationErrors.supportEmail && (
              <p id={ids.supportEmailErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.supportEmail}
              </p>
            )}
          </div>

          {/* Support phone */}
          <div className="space-y-1.5">
            <label htmlFor={ids.supportPhone} className="font-semibold text-[var(--text)] block">
              Support phone <span className="text-[var(--status-danger)]">*</span>
            </label>
            <input
              id={ids.supportPhone}
              type="tel"
              value={form.supportPhone}
              onChange={(e) => handleFieldChange('supportPhone', e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, supportPhone: true }))}
              aria-invalid={Boolean(touched.supportPhone && validationErrors.supportPhone)}
              aria-describedby={
                touched.supportPhone && validationErrors.supportPhone
                  ? ids.supportPhoneErr
                  : undefined
              }
              placeholder="+91 80 4123 4567"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] font-mono text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] transition-colors"
            />
            {touched.supportPhone && validationErrors.supportPhone && (
              <p id={ids.supportPhoneErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.supportPhone}
              </p>
            )}
          </div>

          {/* Website (optional) */}
          <div className="space-y-1.5">
            <label htmlFor={ids.website} className="font-semibold text-[var(--text)] block">
              Website <span className="text-[var(--text-subtle)] font-normal">(optional)</span>
            </label>
            <input
              id={ids.website}
              type="url"
              value={form.website || ''}
              onChange={(e) => handleFieldChange('website', e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, website: true }))}
              aria-invalid={Boolean(touched.website && validationErrors.website)}
              aria-describedby={
                touched.website && validationErrors.website ? ids.websiteErr : undefined
              }
              placeholder="https://parkmitra.in"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] font-mono text-xs text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] transition-colors"
            />
            {touched.website && validationErrors.website && (
              <p id={ids.websiteErr} className="text-xs text-[var(--status-danger)]">
                {validationErrors.website}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={updateCompany.isPending || (!isDirty && company.isConfigured)}
          className="min-h-[44px] px-5 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{updateCompany.isPending ? 'Saving...' : 'Save company details'}</span>
        </button>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => {
          if (!updateCompany.isPending) setConfirmOpen(false);
        }}
        onConfirm={handleConfirmSave}
        title="Save company details?"
        consequence="These details appear on tax invoices and statements."
        confirmText="Save company details"
        variant="primary"
        isLoading={updateCompany.isPending}
        summaryRows={[
          { label: 'Legal entity', value: form.legalName.trim() },
          { label: 'CIN', value: form.cin.trim().toUpperCase() },
          { label: 'GSTIN', value: form.gstin.trim().toUpperCase() },
          { label: 'Location', value: `${form.city.trim()}, ${form.state.trim()} ${form.pincode.trim()}` },
        ]}
      />
    </form>
  );
};
