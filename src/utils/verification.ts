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
        className: 'bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--hairline)]',
      };
    case 'under_review':
      return {
        label: 'Under Inspection',
        className: 'bg-[var(--warn-bg)] text-[var(--warn)] border border-[var(--hairline)]',
      };
    case 'needs_clarification':
      return {
        label: 'Clarification Needed',
        className: 'bg-[var(--warn-bg)] text-[var(--warn)] border border-[var(--hairline)]',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        className: 'bg-[var(--bad-bg)] text-[var(--bad)] border border-[var(--hairline)]',
      };
    case 'pending':
    default:
      return {
        label: 'Pending Review',
        className: 'bg-[var(--info-bg)] text-[var(--info)] border border-[var(--hairline)]',
      };
  }
}
