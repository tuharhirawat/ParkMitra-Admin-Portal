import { ParkingSpot, VerificationChecklist, VerificationStatus, VerificationChecklistItem } from '../types';

/**
 * Checks if a parking spot meets all compliance criteria to be approved live.
 * "Approve & Publish" is enabled only when every mandatory active item is Verified.
 */
export function canApproveSpot(spot: ParkingSpot, checklist?: VerificationChecklistItem[]): {
  eligible: boolean;
  missingRequirements: string[];
} {
  const missing: string[] = [];

  if (checklist && checklist.length > 0) {
    const activeMandatory = checklist.filter((item) => item.active && item.mandatory);
    for (const item of activeMandatory) {
      const rec = spot.verificationRecords?.[item.id];
      if (!rec || rec.state !== 'verified') {
        missing.push(`${item.label} must be verified`);
      }
    }
  } else {
    if (spot.verificationChecklist) {
      if (!spot.verificationChecklist.ownershipProof) missing.push('Ownership / Lease proof must be checked');
      if (!spot.verificationChecklist.clearAccessRoute) missing.push('Clear vehicle entry/exit route must be verified');
      if (!spot.verificationChecklist.securityMeasures) missing.push('Security measures must be confirmed');
      if (!spot.verificationChecklist.photosMatchLocation) missing.push('Physical photos must match location');
      if (!spot.verificationChecklist.pricingCompliant) missing.push('Pricing must be compliant');
    }
  }

  return {
    eligible: missing.length === 0,
    missingRequirements: missing,
  };
}

/**
 * Derives verification badge styles and status labels
 */
export function getVerificationStatusBadge(status: VerificationStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'Approved & Live',
        className: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]',
      };
    case 'under_review':
      return {
        label: 'Under Inspection',
        className: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]',
      };
    case 'needs_clarification':
      return {
        label: 'Clarification Needed',
        className: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        className: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]',
      };
    case 'pending':
    default:
      return {
        label: 'Pending Review',
        className: 'bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)]',
      };
  }
}
