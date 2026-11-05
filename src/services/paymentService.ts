/**
 * Payment Service for booking fee collection.
 * Isolates the payment step so that the demo payment modal can be cleanly
 * swapped for a real payment gateway (Razorpay, Stripe, Fastag) without modifying
 * the booking form or the booking service.
 */

export interface BookingDraft {
  facilityTitle: string;
  slotCode: string;
  driverName: string;
  driverMobile: string;
  vehiclePlate: string;
  vehicleName: string;
  timeWindow: string;
  baseAmount: number;
  platformFee: number;
  taxAmount: number;
  totalAmount: number;
}

export interface PaymentResult {
  paid: boolean;
  reference?: string;
}

type PaymentListener = () => void;

interface PendingPaymentSession {
  amount: number;
  draft: BookingDraft;
  isSaving: boolean;
  resolve: (result: PaymentResult) => void;
}

let currentSession: PendingPaymentSession | null = null;
const listeners = new Set<PaymentListener>();

function notify() {
  listeners.forEach((listener) => listener());
}

export const paymentService = {
  /**
   * TODO(API): Replace the demo modal with the real payment gateway flow. The server must create the booking only after payment is verified.
   *
   * Initiates payment collection for a booking draft.
   * In demo mode, this opens the DemoPaymentModal and resolves when the admin
   * marks it as fully paid or cancels the payment.
   */
  async collectPayment(amount: number, bookingDraft: BookingDraft): Promise<PaymentResult> {
    return new Promise<PaymentResult>((resolve) => {
      currentSession = {
        amount,
        draft: bookingDraft,
        isSaving: false,
        resolve,
      };
      notify();
    });
  },

  /**
   * Returns current active payment session for the DemoPaymentModal.
   */
  getSession(): PendingPaymentSession | null {
    return currentSession;
  },

  /**
   * Sets saving state to disable buttons during booking creation.
   */
  setSaving(saving: boolean): void {
    if (currentSession) {
      currentSession.isSaving = saving;
      notify();
    }
  },

  /**
   * Marks demo payment as confirmed.
   */
  confirmPayment(): void {
    if (currentSession) {
      const resolver = currentSession.resolve;
      currentSession.isSaving = true;
      notify();
      resolver({
        paid: true,
        reference: `DEMO-TXN-${Date.now()}`,
      });
    }
  },

  /**
   * Cancels demo payment, creating nothing and preserving form inputs.
   */
  cancelPayment(): void {
    if (currentSession) {
      const resolver = currentSession.resolve;
      currentSession = null;
      notify();
      resolver({ paid: false });
    }
  },

  /**
   * Closes the session once the booking creation has succeeded.
   */
  closeSession(): void {
    currentSession = null;
    notify();
  },

  /**
   * Subscribes to payment session changes.
   */
  subscribe(listener: PaymentListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
