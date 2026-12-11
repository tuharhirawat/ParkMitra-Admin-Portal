import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import {
  Settings,
  X,
  Plus,
  Edit2,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { AdminChecklistItem } from '../types';
import { useAdmin } from '../context/AdminContext';
import {
  useChecklistItems,
  useCreateChecklistItem,
  useUpdateChecklistItem,
} from '../hooks/useAdminSpaces';
import {
  CHECKLIST_LABEL_MIN_LENGTH,
  CHECKLIST_LABEL_MAX_LENGTH,
  CHECKLIST_DESC_MAX_LENGTH,
  formatSpaceErrorMessage,
  groupChecklistByCategory,
} from '../utils/spaces';
import { EmptyState } from './common/EmptyState';
import { ErrorState } from './common/ErrorState';

export interface ChecklistManagerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onToast: (message: string) => void;
}

export const ChecklistManagerDialog: React.FC<ChecklistManagerDialogProps> = ({
  isOpen,
  onClose,
  onToast,
}) => {
  const { currentUser } = useAdmin();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  const {
    data: checklistItems,
    isLoading,
    error,
    refetch,
  } = useChecklistItems(isOpen);

  const createMutation = useCreateChecklistItem();
  const updateMutation = useUpdateChecklistItem();

  // Add item form state
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<'Site inspection' | 'Documents'>('Site inspection');
  const [newDesc, setNewDesc] = useState('');
  const [newMandatory, setNewMandatory] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit item state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editMandatory, setEditMandatory] = useState(true);
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      setEditError(null);
      setEditingItemId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !createMutation.isPending && !updateMutation.isPending) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, createMutation.isPending, updateMutation.isPending, onClose]);

  const groupedItems = useMemo(
    () => groupChecklistByCategory(checklistItems || []),
    [checklistItems]
  );

  if (!isOpen) return null;

  const adminName = currentUser?.fullName || currentUser?.name || 'Admin';
  const trimmedLabel = newLabel.trim();
  const trimmedNewDesc = newDesc.trim();

  const handleAddChecklistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createMutation.isPending) return;

    if (
      trimmedLabel.length < CHECKLIST_LABEL_MIN_LENGTH ||
      trimmedLabel.length > CHECKLIST_LABEL_MAX_LENGTH
    ) {
      setFormError(
        `Label must be between ${CHECKLIST_LABEL_MIN_LENGTH} and ${CHECKLIST_LABEL_MAX_LENGTH} characters.`
      );
      return;
    }
    if (trimmedNewDesc.length > CHECKLIST_DESC_MAX_LENGTH) {
      setFormError(`Description must not exceed ${CHECKLIST_DESC_MAX_LENGTH} characters.`);
      return;
    }

    setFormError(null);
    try {
      await createMutation.mutateAsync({
        payload: {
          label: trimmedLabel,
          description: trimmedNewDesc || undefined,
          category: newCategory,
          mandatory: newMandatory,
        },
        adminName,
      });
      setNewLabel('');
      setNewDesc('');
      setNewMandatory(true);
      onToast('Checklist item added');
    } catch (err: any) {
      setFormError(formatSpaceErrorMessage(err, 'checklist'));
    }
  };

  const handleStartEdit = (item: AdminChecklistItem) => {
    setEditingItemId(item.id);
    setEditDesc(item.description || '');
    setEditMandatory(item.mandatory);
    setEditActive(item.active);
    setEditError(null);
  };

  const handleSaveEdit = async (id: string) => {
    if (updateMutation.isPending) return;
    const trimmedEditDesc = editDesc.trim();
    if (trimmedEditDesc.length > CHECKLIST_DESC_MAX_LENGTH) {
      setEditError(`Description must not exceed ${CHECKLIST_DESC_MAX_LENGTH} characters.`);
      return;
    }

    setEditError(null);
    try {
      await updateMutation.mutateAsync({
        id,
        payload: {
          description: trimmedEditDesc,
          mandatory: editMandatory,
          active: editActive,
        },
        adminName,
      });
      setEditingItemId(null);
      onToast('Checklist item updated');
    } catch (err: any) {
      setEditError(formatSpaceErrorMessage(err, 'checklist'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 pm-overlay flex items-center justify-center p-3 sm:p-5 max-sm:p-0"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !createMutation.isPending && !updateMutation.isPending) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-2xl pm-dialog max-sm:rounded-none max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:max-w-none overflow-hidden flex flex-col max-h-[90dvh]"
      >
        {/* Sticky Header */}
        <header className="p-4 sm:px-5 border-b border-[var(--hairline)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="type-section-title text-[var(--text)] flex items-center gap-2"
            >
              <Settings className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
              <span>Global Verification Checklist</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Configure verification criteria applied to parking space reviews. Inactive items are
              preserved for historical records.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pm-btn-ghost-pill !p-0 !w-[44px] !min-h-[44px] -mr-2 -mt-1 shrink-0"
            aria-label="Close checklist manager"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-5 text-xs flex-1">
          {/* Add New Item Form */}
          <form
            onSubmit={handleAddChecklistItem}
            className="p-4 pm-inner space-y-3"
          >
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text)]">
              <Plus className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Add Checklist Item</span>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-2.5 pm-alert-bad flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="checklist-new-label"
                  className="text-[11px] text-[var(--text-subtle)] font-medium block mb-1"
                >
                  Label <span className="text-[var(--bad)]">*</span>
                </label>
                <input
                  id="checklist-new-label"
                  type="text"
                  required
                  minLength={CHECKLIST_LABEL_MIN_LENGTH}
                  maxLength={CHECKLIST_LABEL_MAX_LENGTH}
                  value={newLabel}
                  onChange={(e) => {
                    setNewLabel(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. CCTV recording archival verification"
                  className="pm-input"
                />
              </div>

              <div>
                <label
                  htmlFor="checklist-new-category"
                  className="text-[11px] text-[var(--text-subtle)] font-medium block mb-1"
                >
                  Category
                </label>
                <select
                  id="checklist-new-category"
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as 'Site inspection' | 'Documents')
                  }
                  className="pm-select cursor-pointer"
                >
                  <option value="Site inspection">Site inspection</option>
                  <option value="Documents">Documents</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="checklist-new-desc"
                className="text-[11px] text-[var(--text-subtle)] font-medium block mb-1"
              >
                Description (Optional)
              </label>
              <input
                id="checklist-new-desc"
                type="text"
                maxLength={CHECKLIST_DESC_MAX_LENGTH}
                value={newDesc}
                onChange={(e) => {
                  setNewDesc(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. Check DVR preserves at least 14 days of surveillance"
                className="pm-input"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5 min-h-[44px]">
                <button
                  type="button"
                  role="switch"
                  aria-checked={newMandatory}
                  aria-label="Mandatory item"
                  onClick={() => setNewMandatory((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    newMandatory
                      ? 'bg-[var(--ink)] border-[var(--ink)]'
                      : 'bg-[var(--track)] border-[var(--hairline)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full shadow-xs transition-transform ${
                      newMandatory ? 'translate-x-5 bg-[var(--on-ink)]' : 'translate-x-1 bg-[var(--card-solid)]'
                    }`}
                  />
                </button>
                <span className="text-xs text-[var(--text)] font-medium">
                  Mandatory (required for approval)
                </span>
              </div>

              <button
                type="submit"
                disabled={
                  createMutation.isPending || trimmedLabel.length < CHECKLIST_LABEL_MIN_LENGTH
                }
                className="pm-btn-primary"
              >
                {createMutation.isPending && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Add item</span>
              </button>
            </div>
          </form>

          {/* Items List */}
          {isLoading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading checklist items">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] animate-pulse space-y-2"
                >
                  <div className="h-4 w-1/2 bg-[var(--border)] rounded" />
                  <div className="h-3 w-3/4 bg-[var(--border)] rounded" />
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState
              error={error}
              title="Unable to Load Checklist"
              message={formatSpaceErrorMessage(error, 'checklist')}
              onRetry={() => refetch()}
            />
          ) : !checklistItems || checklistItems.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No checklist items yet"
              description="Add verification items above to guide reviewers when inspecting new parking spaces."
            />
          ) : (
            <div className="space-y-4">
              {groupedItems.map(([category, items]) => (
                <section key={category} className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-subtle)] border-b border-[var(--border)] pb-1">
                    {category} ({items.length})
                  </h3>

                  <div className="space-y-2">
                    {items.map((item) => {
                      const isEditing = editingItemId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-[18px] border transition-colors ${
                            item.active || isEditing
                              ? 'bg-[var(--card-solid)] border-[var(--hairline)]'
                              : 'bg-[var(--surface-2)] border-[var(--hairline)] opacity-60'
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-3">
                              {editError && (
                                <div
                                  role="alert"
                                  className="p-2.5 pm-alert-bad flex items-start gap-2"
                                >
                                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                                  <span>{editError}</span>
                                </div>
                              )}

                              <div>
                                <label
                                  htmlFor={`edit-label-${item.id}`}
                                  className="text-[11px] text-[var(--text-subtle)] font-medium block mb-1"
                                >
                                  Label (read-only)
                                </label>
                                <input
                                  id={`edit-label-${item.id}`}
                                  type="text"
                                  value={item.label}
                                  readOnly
                                  disabled
                                  className="pm-input opacity-60 cursor-not-allowed"
                                />
                                <p className="text-[11px] text-[var(--text-subtle)] mt-1">
                                  To rename an item, deactivate it and add a new one.
                                </p>
                              </div>

                              <div>
                                <label
                                  htmlFor={`edit-desc-${item.id}`}
                                  className="text-[11px] text-[var(--text-subtle)] font-medium block mb-1"
                                >
                                  Description
                                </label>
                                <input
                                  id={`edit-desc-${item.id}`}
                                  type="text"
                                  maxLength={CHECKLIST_DESC_MAX_LENGTH}
                                  value={editDesc}
                                  onChange={(e) => setEditDesc(e.target.value)}
                                  placeholder="Optional description / guidance"
                                  className="pm-input"
                                />
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <div className="flex flex-wrap items-center gap-4">
                                  <div className="flex items-center gap-2 min-h-[44px]">
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={editMandatory}
                                      aria-label={`Mandatory for ${item.label}`}
                                      onClick={() => setEditMandatory((prev) => !prev)}
                                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                                        editMandatory
                                          ? 'bg-[var(--ink)] border-[var(--ink)]'
                                          : 'bg-[var(--track)] border-[var(--hairline)]'
                                      }`}
                                    >
                                      <span
                                        className={`inline-block h-4 w-4 transform rounded-full shadow-xs transition-transform ${
                                          editMandatory ? 'translate-x-5 bg-[var(--on-ink)]' : 'translate-x-1 bg-[var(--card-solid)]'
                                        }`}
                                      />
                                    </button>
                                    <span className="text-xs font-medium text-[var(--text)]">
                                      Mandatory
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 min-h-[44px]">
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={editActive}
                                      aria-label={`Active status for ${item.label}`}
                                      onClick={() => setEditActive((prev) => !prev)}
                                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                                        editActive
                                          ? 'bg-[var(--ink)] border-[var(--ink)]'
                                          : 'bg-[var(--track)] border-[var(--hairline)]'
                                      }`}
                                    >
                                      <span
                                        className={`inline-block h-4 w-4 transform rounded-full shadow-xs transition-transform ${
                                          editActive ? 'translate-x-5 bg-[var(--on-ink)]' : 'translate-x-1 bg-[var(--card-solid)]'
                                        }`}
                                      />
                                    </button>
                                    <span className="text-xs font-medium text-[var(--text)]">
                                      Active
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemId(null)}
                                    disabled={updateMutation.isPending}
                                    className="pm-btn-secondary-pill"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(item.id)}
                                    disabled={updateMutation.isPending}
                                    className="pm-btn-primary"
                                  >
                                    {updateMutation.isPending && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    )}
                                    <span>Save</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-[var(--text)]">
                                    {item.label}
                                  </span>
                                  {item.mandatory ? (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--bad-bg)] text-[var(--bad)] border border-[color-mix(in_srgb,var(--bad)_24%,transparent)]">
                                      Mandatory
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--surface-2)] text-[var(--text-subtle)] border border-[var(--hairline)]">
                                      Optional
                                    </span>
                                  )}
                                  {!item.active && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border-strong)]">
                                      Inactive
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                                    {item.description}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleStartEdit(item)}
                                className="pm-btn-ghost-pill shrink-0"
                                aria-label={`Edit ${item.label}`}
                              >
                                <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span className="text-[11px] font-medium">Edit</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <footer className="p-3.5 sm:px-5 border-t border-[var(--hairline)] flex justify-end shrink-0 pb-[max(14px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="pm-btn-secondary-pill"
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
};
