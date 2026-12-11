import React, { useEffect, useId, useMemo, useState } from 'react';
import { History, Info, Percent, Save, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useAdminPricing,
  useAdminPricingHistory,
  useUpdateAdminPricing,
} from '../../hooks/useAdminSettings';
import { AdminPricingValues, UpdateAdminPricingRequest } from '../../types';
import {
  computePricingDeltas,
  extractSettingsErrorCode,
  formatPricingHistoryActor,
  formatPricingVersionChip,
  formatSettingsErrorMessage,
  formatSettingsIstDateTime,
  hasPricingChanged,
  validatePricingInput,
} from '../../utils/settings';
import { ConfirmDialog } from '../ConfirmDialog';
import { ErrorState } from '../common/ErrorState';
import { InfoTip } from '../common/InfoTip';
import { Skeleton } from '../common/Skeletons';

interface PricingTabProps {
  onToast: (message: string) => void;
}

function parsePercentInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const num = Number(trimmed);
  return num;
}

export const PricingTab: React.FC<PricingTabProps> = ({ onToast }) => {
  const pricingQuery = useAdminPricing();
  const [historyPage, setHistoryPage] = useState(1);
  const historyQuery = useAdminPricingHistory(historyPage);
  const updatePricing = useUpdateAdminPricing();

  // Controlled form state
  const [commissionInput, setCommissionInput] = useState('15');
  const [serviceFeeEnabled, setServiceFeeEnabled] = useState(false);
  const [serviceFeeInput, setServiceFeeInput] = useState('0');
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstInput, setGstInput] = useState('18');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<UpdateAdminPricingRequest | null>(
    null
  );

  const commissionId = useId();
  const commissionErrId = useId();
  const serviceFeeId = useId();
  const serviceFeeErrId = useId();
  const gstId = useId();
  const gstErrId = useId();
  const reasonId = useId();
  const reasonErrId = useId();

  // Sync loaded server pricing into form state
  useEffect(() => {
    if (!pricingQuery.data) return;
    const p = pricingQuery.data;
    setCommissionInput(String(p.hostCommissionPercent));
    setServiceFeeEnabled(Boolean(p.serviceFeeEnabled));
    setServiceFeeInput(String(p.serviceFeePercent));
    setGstEnabled(Boolean(p.gstEnabled));
    setGstInput(String(p.gstPercent));
    setReason('');
    setTouched({});
    setSubmitError(null);
  }, [pricingQuery.data]);

  const initialValues: AdminPricingValues | null = useMemo(() => {
    if (!pricingQuery.data) return null;
    return {
      hostCommissionPercent: pricingQuery.data.hostCommissionPercent,
      serviceFeeEnabled: pricingQuery.data.serviceFeeEnabled,
      serviceFeePercent: pricingQuery.data.serviceFeePercent,
      gstEnabled: pricingQuery.data.gstEnabled,
      gstPercent: pricingQuery.data.gstPercent,
    };
  }, [pricingQuery.data]);

  const parsedValues: AdminPricingValues = useMemo(() => {
    const safeInitial = initialValues ?? {
      hostCommissionPercent: 0,
      serviceFeeEnabled: false,
      serviceFeePercent: 0,
      gstEnabled: false,
      gstPercent: 0,
    };
    const hostComm = parsePercentInput(commissionInput);
    const svcPct = serviceFeeEnabled
      ? parsePercentInput(serviceFeeInput)
      : Math.max(0, safeInitial.serviceFeePercent || 0);
    const effectiveGstEnabled = serviceFeeEnabled ? gstEnabled : false;
    const gstPct =
      serviceFeeEnabled && gstEnabled
        ? parsePercentInput(gstInput)
        : Math.max(0, safeInitial.gstPercent || 0);

    return {
      hostCommissionPercent: hostComm,
      serviceFeeEnabled,
      serviceFeePercent: svcPct,
      gstEnabled: effectiveGstEnabled,
      gstPercent: gstPct,
    };
  }, [
    commissionInput,
    serviceFeeEnabled,
    serviceFeeInput,
    gstEnabled,
    gstInput,
    initialValues,
  ]);

  const validationErrors = useMemo(
    () =>
      validatePricingInput({
        ...parsedValues,
        reason,
      }),
    [parsedValues, reason]
  );

  const isChanged = useMemo(() => {
    if (!initialValues) return false;
    return hasPricingChanged(initialValues, parsedValues);
  }, [initialValues, parsedValues]);

  const isFormValid = Object.keys(validationErrors).length === 0;
  const canSubmit = isChanged && isFormValid && !updatePricing.isPending;

  const changedDeltas = useMemo(() => {
    if (!initialValues) return [];
    return computePricingDeltas(initialValues, parsedValues);
  }, [initialValues, parsedValues]);

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      hostCommissionPercent: true,
      serviceFeePercent: true,
      gstPercent: true,
      reason: true,
    });
    setSubmitError(null);

    if (!isChanged || !isFormValid) return;

    // Ensure no NaN or negative values are ever sent
    const payload: UpdateAdminPricingRequest = {
      hostCommissionPercent: Math.max(0, parsedValues.hostCommissionPercent),
      serviceFeeEnabled: parsedValues.serviceFeeEnabled,
      serviceFeePercent: parsedValues.serviceFeeEnabled
        ? Math.max(0, parsedValues.serviceFeePercent)
        : Math.max(0, initialValues?.serviceFeePercent || 0),
      gstEnabled: parsedValues.serviceFeeEnabled && parsedValues.gstEnabled,
      gstPercent:
        parsedValues.serviceFeeEnabled && parsedValues.gstEnabled
          ? Math.max(0, parsedValues.gstPercent)
          : Math.max(0, initialValues?.gstPercent || 0),
      reason: reason.trim(),
    };

    setPendingPayload(payload);
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    if (!pendingPayload) return;
    setSubmitError(null);
    try {
      await updatePricing.mutateAsync(pendingPayload);
      setReason('');
      setTouched({});
      setHistoryPage(1);
      onToast('Pricing rules updated successfully.');
    } catch (err) {
      setSubmitError(
        formatSettingsErrorMessage(err, 'Failed to update pricing rules.')
      );
    }
  };

  // First-load skeleton
  if (pricingQuery.isPending && !pricingQuery.data) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading pricing rules">
        <div className="p-6 pm-card space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
            <Skeleton className="h-24 rounded-[18px]" />
            <Skeleton className="h-24 rounded-[18px]" />
            <Skeleton className="h-24 rounded-[18px]" />
          </div>
          <Skeleton className="h-24 w-full rounded-[18px]" />
        </div>
        <div className="p-6 pm-card space-y-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-16 w-full rounded-[18px]" />
          <Skeleton className="h-16 w-full rounded-[18px]" />
        </div>
      </div>
    );
  }

  if (pricingQuery.isError && !pricingQuery.data) {
    const isPricingNotConfigured =
      extractSettingsErrorCode(pricingQuery.error) === 'PRICING_NOT_CONFIGURED';
    return (
      <ErrorState
        title={
          isPricingNotConfigured
            ? 'Pricing Not Configured'
            : 'Unable to Load Pricing Rules'
        }
        message={
          isPricingNotConfigured
            ? 'Pricing has not been set up on the server yet. Ask a developer to run the pricing seed.'
            : formatSettingsErrorMessage(
                pricingQuery.error,
                'Could not load platform pricing configuration.'
              )
        }
        onRetry={() => pricingQuery.refetch()}
      />
    );
  }

  const pricing = pricingQuery.data!;
  const versionLabel = formatPricingVersionChip(pricing.version);
  const reasonLen = reason.trim().length;

  return (
    <div className="space-y-6">
      {/* Card: Pricing rules */}
      <form
        onSubmit={handleOpenConfirm}
        noValidate
        className="p-6 pm-card space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-6 border-b border-[var(--hairline)]">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="type-section-title text-[var(--text)]">Pricing rules</h2>
              <InfoTip
                label="Pricing rules info"
                content="Platform commission is deducted from host payouts; optional service fee and GST apply to new customer bookings only."
              />
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[var(--track)] text-[var(--text)]">
                Version {versionLabel}
              </span>
            </div>
            {pricing.updatedAt && (
              <p className="type-meta text-[var(--text-muted)] mt-1">
                Last changed {formatSettingsIstDateTime(pricing.updatedAt)}
                {pricing.updatedByName ? ` by ${pricing.updatedByName}` : ''}
              </p>
            )}
          </div>

          {isChanged && (
            <span className="self-start px-2.5 py-1 rounded-full bg-[var(--warn-bg)] text-[var(--warn)] text-[11px] font-semibold">
              Unsaved changes
            </span>
          )}
        </div>

        {submitError && (
          <div
            role="alert"
            className="p-3.5 pm-alert-bad text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">
          {/* Platform commission (%) */}
          <div className="p-4 pm-inner space-y-2.5">
            <label
              htmlFor={commissionId}
              className="type-label text-[var(--text)] block"
            >
              Platform commission (%)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-[160px]">
                <input
                  id={commissionId}
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={commissionInput}
                  onChange={(e) => {
                    setCommissionInput(e.target.value);
                    setTouched((prev) => ({ ...prev, hostCommissionPercent: true }));
                  }}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, hostCommissionPercent: true }))
                  }
                  aria-invalid={Boolean(
                    touched.hostCommissionPercent &&
                      validationErrors.hostCommissionPercent
                  )}
                  aria-describedby={
                    touched.hostCommissionPercent &&
                    validationErrors.hostCommissionPercent
                      ? commissionErrId
                      : undefined
                  }
                  className={`pm-input !pr-8 font-mono text-sm tabular-nums ${
                    touched.hostCommissionPercent && validationErrors.hostCommissionPercent
                      ? 'pm-input--error'
                      : ''
                  }`}
                />
                <Percent
                  className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>
            {touched.hostCommissionPercent &&
              validationErrors.hostCommissionPercent && (
                <p id={commissionErrId} className="pm-field-error">
                  {validationErrors.hostCommissionPercent}
                </p>
              )}
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              Taken from the host&apos;s earnings on each booking
            </p>
          </div>

          {/* Service fee switch + % */}
          <div className="p-4 pm-inner space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor={serviceFeeId}
                className="type-label text-[var(--text)]"
              >
                Service fee
              </label>
              <button
                type="button"
                role="switch"
                aria-checked={serviceFeeEnabled}
                aria-label="Toggle service fee"
                onClick={() => {
                  const next = !serviceFeeEnabled;
                  setServiceFeeEnabled(next);
                  if (!next) {
                    setGstEnabled(false);
                  }
                }}
                className="min-h-[44px] min-w-[44px] -my-2 inline-flex items-center justify-end cursor-pointer focus:outline-none group"
              >
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors group-focus-visible:ring-2 group-focus-visible:ring-[var(--accent)] ${
                    serviceFeeEnabled
                      ? 'bg-[var(--ink)] border-[var(--ink)]'
                      : 'bg-[var(--track)] border-[var(--hairline)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full shadow-xs transition-transform ${
                      serviceFeeEnabled
                        ? 'translate-x-6 bg-[var(--on-ink)]'
                        : 'translate-x-1 bg-[var(--card-solid)]'
                    }`}
                  />
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-[160px]">
                <input
                  id={serviceFeeId}
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  disabled={!serviceFeeEnabled}
                  value={serviceFeeInput}
                  onChange={(e) => {
                    setServiceFeeInput(e.target.value);
                    setTouched((prev) => ({ ...prev, serviceFeePercent: true }));
                  }}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, serviceFeePercent: true }))
                  }
                  aria-invalid={Boolean(
                    serviceFeeEnabled &&
                      touched.serviceFeePercent &&
                      validationErrors.serviceFeePercent
                  )}
                  aria-describedby={
                    serviceFeeEnabled &&
                    touched.serviceFeePercent &&
                    validationErrors.serviceFeePercent
                      ? serviceFeeErrId
                      : undefined
                  }
                  className={`pm-input !pr-8 font-mono text-sm tabular-nums disabled:opacity-45 disabled:cursor-not-allowed ${
                    serviceFeeEnabled && touched.serviceFeePercent && validationErrors.serviceFeePercent
                      ? 'pm-input--error'
                      : ''
                  }`}
                />
                <Percent
                  className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {serviceFeeEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            {serviceFeeEnabled &&
              touched.serviceFeePercent &&
              validationErrors.serviceFeePercent && (
                <p id={serviceFeeErrId} className="pm-field-error">
                  {validationErrors.serviceFeePercent}
                </p>
              )}

            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              Added to what the customer pays
            </p>
          </div>

          {/* GST on service fee switch + % */}
          <div className="p-4 pm-inner space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor={gstId}
                className="type-label text-[var(--text)]"
              >
                GST on service fee
              </label>
              <button
                type="button"
                role="switch"
                aria-checked={serviceFeeEnabled && gstEnabled}
                aria-label="Toggle GST on service fee"
                disabled={!serviceFeeEnabled}
                onClick={() => setGstEnabled((prev) => !prev)}
                className="min-h-[44px] min-w-[44px] -my-2 inline-flex items-center justify-end cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none group"
              >
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors group-focus-visible:ring-2 group-focus-visible:ring-[var(--accent)] ${
                    serviceFeeEnabled && gstEnabled
                      ? 'bg-[var(--ink)] border-[var(--ink)]'
                      : 'bg-[var(--track)] border-[var(--hairline)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full shadow-xs transition-transform ${
                      serviceFeeEnabled && gstEnabled
                        ? 'translate-x-6 bg-[var(--on-ink)]'
                        : 'translate-x-1 bg-[var(--card-solid)]'
                    }`}
                  />
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-[160px]">
                <input
                  id={gstId}
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  disabled={!serviceFeeEnabled || !gstEnabled}
                  value={gstInput}
                  onChange={(e) => {
                    setGstInput(e.target.value);
                    setTouched((prev) => ({ ...prev, gstPercent: true }));
                  }}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, gstPercent: true }))
                  }
                  aria-invalid={Boolean(
                    serviceFeeEnabled &&
                      gstEnabled &&
                      touched.gstPercent &&
                      validationErrors.gstPercent
                  )}
                  aria-describedby={
                    serviceFeeEnabled &&
                    gstEnabled &&
                    touched.gstPercent &&
                    validationErrors.gstPercent
                      ? gstErrId
                      : undefined
                  }
                  className={`pm-input !pr-8 font-mono text-sm tabular-nums disabled:opacity-45 disabled:cursor-not-allowed ${
                    serviceFeeEnabled && gstEnabled && touched.gstPercent && validationErrors.gstPercent
                      ? 'pm-input--error'
                      : ''
                  }`}
                />
                <Percent
                  className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {!serviceFeeEnabled
                  ? 'Requires service fee'
                  : gstEnabled
                  ? 'Enabled'
                  : 'Disabled'}
              </span>
            </div>

            {serviceFeeEnabled &&
              gstEnabled &&
              touched.gstPercent &&
              validationErrors.gstPercent && (
                <p id={gstErrId} className="pm-field-error">
                  {validationErrors.gstPercent}
                </p>
              )}
          </div>
        </div>

        {/* Info note */}
        <div className="p-3.5 pm-inner flex items-start gap-2.5 text-xs text-[var(--text-muted)]">
          <Info className="w-4 h-4 text-[var(--text-subtle)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Changes apply to new bookings only. Existing bookings keep the rates they were
            created with. It can take about a minute to reach every server.
          </span>
        </div>

        {/* Reason for change */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={reasonId}
              className="type-label text-[var(--text)]"
            >
              Reason for change <span className="text-[var(--bad)]">*</span>
            </label>
            <span
              className={`text-[11px] font-mono tabular-nums ${
                reasonLen > 500
                  ? 'text-[var(--bad)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {reasonLen} / 500
            </span>
          </div>
          <textarea
            id={reasonId}
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setTouched((prev) => ({ ...prev, reason: true }));
            }}
            onBlur={() => setTouched((prev) => ({ ...prev, reason: true }))}
            placeholder="Describe why pricing rates are being updated (10 to 500 characters)..."
            aria-invalid={Boolean(touched.reason && validationErrors.reason)}
            aria-describedby={
              touched.reason && validationErrors.reason ? reasonErrId : undefined
            }
            className={`pm-textarea text-sm ${
              touched.reason && validationErrors.reason ? 'pm-input--error' : ''
            }`}
          />
          {touched.reason && validationErrors.reason && (
            <p id={reasonErrId} className="pm-field-error">
              {validationErrors.reason}
            </p>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={!canSubmit}
            className="pm-btn-primary"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{updatePricing.isPending ? 'Saving...' : 'Save pricing'}</span>
          </button>
        </div>
      </form>

      {/* Card: Change history */}
      <section
        aria-labelledby="pricing-history-heading"
        className="p-6 pm-card space-y-6"
      >
        <div className="flex items-center justify-between gap-2 pb-6 border-b border-[var(--hairline)]">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
            <h2 id="pricing-history-heading" className="type-card-title text-[var(--text)]">
              Change history
            </h2>
            <InfoTip
              label="Change history info"
              content="Audit trail of every pricing configuration change including reason, actor, and previous values."
            />
          </div>
          {historyQuery.data && historyQuery.data.total > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              {historyQuery.data.total} {historyQuery.data.total === 1 ? 'change' : 'changes'}
            </span>
          )}
        </div>

        {historyQuery.isPending && !historyQuery.data ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading change history">
            <Skeleton className="h-16 w-full rounded-[18px]" />
            <Skeleton className="h-16 w-full rounded-[18px]" />
          </div>
        ) : historyQuery.isError && !historyQuery.data ? (
          <ErrorState
            title="Unable to Load Change History"
            message={formatSettingsErrorMessage(
              historyQuery.error,
              'Could not load pricing change history.'
            )}
            onRetry={() => historyQuery.refetch()}
          />
        ) : !historyQuery.data || historyQuery.data.data.length === 0 ? (
          <div className="p-6 pm-inner text-center text-xs text-[var(--text-muted)]">
            No changes recorded yet
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {historyQuery.data.data.map((item) => {
                const isInitial = item.previous === null || item.previous === undefined;
                const deltas = isInitial
                  ? []
                  : computePricingDeltas(item.previous, item.values);
                const actor = formatPricingHistoryActor(item.changedByName);
                return (
                  <div
                    key={item.id}
                    className="p-4 pm-inner flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isInitial ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[var(--pill-active)] text-[var(--text)]">
                            Initial values
                          </span>
                        ) : deltas.length > 0 ? (
                          deltas.map((d) => (
                            <span
                              key={d.key}
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[var(--pill-active)] text-[var(--text)] tabular-nums"
                            >
                              {d.chipLabel}
                            </span>
                          ))
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[var(--pill-active)] text-[var(--text-muted)]">
                            Rate snapshot
                          </span>
                        )}
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[var(--track)] text-[var(--text)] shrink-0">
                          Version {formatPricingVersionChip(item.version)}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {item.reason}
                      </p>
                    </div>

                    <div className="sm:text-right shrink-0 space-y-0.5">
                      <div className="text-xs font-medium text-[var(--text)]">{actor}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                        {formatSettingsIstDateTime(item.changedAt)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {historyQuery.data.totalPages > 1 && (
              <div className="pt-6 flex items-center justify-between gap-3 border-t border-[var(--hairline)]">
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  Page {historyQuery.data.page} of {historyQuery.data.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={historyQuery.data.page <= 1 || historyQuery.isFetching}
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                    className="pm-btn-secondary-pill !min-h-[44px]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      historyQuery.data.page >= historyQuery.data.totalPages ||
                      historyQuery.isFetching
                    }
                    onClick={() => setHistoryPage((p) => p + 1)}
                    className="pm-btn-secondary-pill !min-h-[44px]"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* ConfirmDialog before saving */}
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => {
          if (!updatePricing.isPending) setConfirmOpen(false);
        }}
        onConfirm={handleConfirmSave}
        title="Save pricing changes?"
        consequence="This changes the money calculation for all new bookings."
        confirmText="Save pricing"
        variant="primary"
        isLoading={updatePricing.isPending}
        summaryRows={[
          ...changedDeltas.map((d) => ({
            label: d.label,
            value: `${d.oldDisplay} → ${d.newDisplay}`,
          })),
          ...(pendingPayload
            ? [{ label: 'Reason', value: pendingPayload.reason }]
            : []),
        ]}
      />
    </div>
  );
};
