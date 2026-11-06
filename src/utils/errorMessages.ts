/**
 * Central Error Codes & Friendly User-Facing Messages
 * Maps API/service error codes to empathetic, actionable human-readable explanations.
 */

export interface FriendlyError {
  title: string;
  message: string;
  code?: string;
}

export const ERROR_CODE_MAP: Record<string, FriendlyError> = {
  SLOT_UNAVAILABLE: {
    title: 'Parking Bay Unavailable',
    message: 'The selected parking slot is already occupied or reserved during this time window. Please choose another slot.',
  },
  SLOT_CONFLICT: {
    title: 'Slot Scheduling Conflict',
    message: 'Another driver has reserved this bay for an overlapping time interval. Please select an alternate slot or adjust duration.',
  },
  VEHICLE_CONFLICT: {
    title: 'Vehicle Reservation Conflict',
    message: 'This vehicle already has an active or overlapping reservation at this parking facility.',
  },
  PAYMENT_REQUIRED_NOT_SUPPORTED: {
    title: 'Payment Gateway Required',
    message: 'This reschedule increases reservation time and requires additional payment. Online customer payment gateway integration is required for paid extensions.',
  },
  SUPER_ADMIN_PROTECTED: {
    title: 'Super Admin Protected',
    message: 'Super Administrator accounts are protected by platform security policy and cannot be demoted, modified, or deactivated.',
  },
  CANNOT_DEACTIVATE_SELF: {
    title: 'Cannot Deactivate Self',
    message: 'You cannot deactivate your own administrative account while logged in.',
  },
  CANNOT_REMOVE_SUPER_ADMIN: {
    title: 'Super Admin Required',
    message: 'The platform must maintain at least one active Super Administrator in the team roster.',
  },
  BOOKING_NOT_FOUND: {
    title: 'Booking Not Found',
    message: 'The requested reservation record could not be found. It may have been cancelled or removed.',
  },
  SPOT_NOT_FOUND: {
    title: 'Parking Space Not Found',
    message: 'The requested parking facility or space record is not available in the database.',
  },
  INVALID_DURATION: {
    title: 'Invalid Duration',
    message: 'Reservation duration must be in 30-minute intervals and cannot span across midnight.',
  },
  PAST_TIME_NOT_ALLOWED: {
    title: 'Past Time Not Allowed',
    message: 'Cannot schedule a booking in the past. Please select a future time window for the facility timezone.',
  },
  UNAUTHORIZED: {
    title: 'Authentication Required',
    message: 'Your administrative session has expired or is invalid. Please sign in again.',
  },
  NOT_AN_ADMIN: {
    title: 'Not an Administrator',
    message: 'This ParkMitra account is valid but does not have administrative access assigned in the system.',
  },
  FORBIDDEN_ROLE: {
    title: 'Insufficient Permissions',
    message: 'Your assigned administrative role does not have permission to access or modify this resource.',
  },
  MANDATORY_ITEMS_PENDING: {
    title: 'Mandatory Verification Incomplete',
    message: 'All mandatory physical and document verification items must be verified before approving this parking space.',
  },
  ALREADY_PAID: {
    title: 'Payout Already Disbursed',
    message: 'This host payout batch or transaction has already been settled and disbursed.',
  },
  FORBIDDEN: {
    title: 'Access Denied',
    message: 'You do not have administrative permission to perform this specific action.',
  },
  NETWORK_ERROR: {
    title: 'Connection Interrupted',
    message: 'Unable to connect to the server. Please verify your internet connection and try again.',
  },
};

/**
 * Extracts a friendly title and description from any error object or code.
 */
export function getFriendlyErrorMessage(error: unknown, fallbackTitle: string = 'Operation Failed'): FriendlyError {
  if (!error) {
    return {
      title: fallbackTitle,
      message: 'An unexpected issue occurred. Please try again.',
    };
  }

  // Check if string matches code directly
  if (typeof error === 'string') {
    const code = error.trim().toUpperCase();
    if (ERROR_CODE_MAP[code]) {
      return { ...ERROR_CODE_MAP[code], code };
    }
    return {
      title: fallbackTitle,
      message: error,
    };
  }

  if (typeof error === 'object' && error !== null) {
    const errObj = error as Record<string, any>;
    const code = (errObj.code || errObj.errorCode || errObj.statusText || '') as string;
    const upperCode = code.toUpperCase();
    
    if (ERROR_CODE_MAP[upperCode]) {
      return { ...ERROR_CODE_MAP[upperCode], code: upperCode };
    }

    // Check message string for embedded codes
    const msg = (errObj.message || errObj.error || '') as string;
    for (const [key, value] of Object.entries(ERROR_CODE_MAP)) {
      if (msg.includes(key)) {
        return { ...value, code: key };
      }
    }

    if (msg && !msg.includes('Error:') && !msg.includes('at ') && msg.length < 150) {
      return {
        title: fallbackTitle,
        message: msg,
      };
    }
  }

  return {
    title: fallbackTitle,
    message: 'Unable to complete your request right now. Please retry in a moment.',
  };
}
