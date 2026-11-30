export interface RazorpayOrderDetails {
  orderId: string;
  keyId: string;
  amountInPaise: number;
}

export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
    metadata?: Record<string, unknown>;
  };
}

export interface OpenRazorpayCheckoutOptions {
  order: RazorpayOrderDetails;
  description: string;
  prefill: {
    name: string;
    email?: string | null;
    contact?: string | null;
  };
  onSuccess: (response: RazorpaySuccessResponse) => void;
  onFailure: (error: RazorpayFailureResponse | Error) => void;
  onDismiss: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (response: any) => void) => void;
    };
  }
}

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
let scriptLoadPromise: Promise<void> | null = null;

/**
 * Ensures only one of success, failure, or dismiss runs for a Razorpay checkout attempt.
 * Any dismiss event fired after payment success or failure is ignored.
 */
export function createRazorpayOutcomeDispatcher(callbacks: {
  onSuccess: (response: RazorpaySuccessResponse) => void;
  onFailure: (error: RazorpayFailureResponse | Error) => void;
  onDismiss: () => void;
}) {
  let settled = false;

  return {
    isSettled: () => settled,
    handleSuccess: (response: RazorpaySuccessResponse) => {
      if (settled) return;
      settled = true;
      callbacks.onSuccess(response);
    },
    handleFailure: (error: RazorpayFailureResponse | Error) => {
      if (settled) return;
      settled = true;
      callbacks.onFailure(error);
    },
    handleDismiss: () => {
      if (settled) return;
      settled = true;
      callbacks.onDismiss();
    },
  };
}

/**
 * Loads https://checkout.razorpay.com/v1/checkout.js once.
 * Rejects with "The payment window could not be loaded" if script loading fails.
 */
export function loadRazorpayScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('The payment window could not be loaded'));
  }

  if (typeof window.Razorpay === 'function') {
    return Promise.resolve();
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_URL}"]`
    );

    if (existing) {
      if (typeof window.Razorpay === 'function') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => {
        if (typeof window.Razorpay === 'function') {
          resolve();
        } else {
          scriptLoadPromise = null;
          reject(new Error('The payment window could not be loaded'));
        }
      });
      existing.addEventListener('error', () => {
        scriptLoadPromise = null;
        reject(new Error('The payment window could not be loaded'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;

    script.onload = () => {
      if (typeof window.Razorpay === 'function') {
        resolve();
      } else {
        scriptLoadPromise = null;
        reject(new Error('The payment window could not be loaded'));
      }
    };

    script.onerror = () => {
      scriptLoadPromise = null;
      script.remove();
      reject(new Error('The payment window could not be loaded'));
    };

    document.body.appendChild(script);
  });

  return scriptLoadPromise;
}

/**
 * Loads Razorpay Checkout and opens the modal for an already-created Razorpay order.
 * Guarantees that exactly one of onSuccess, onFailure, or onDismiss is invoked.
 */
export async function openRazorpayCheckout(
  options: OpenRazorpayCheckoutOptions
): Promise<void> {
  await loadRazorpayScript();

  if (typeof window.Razorpay !== 'function') {
    throw new Error('The payment window could not be loaded');
  }

  const dispatcher = createRazorpayOutcomeDispatcher({
    onSuccess: options.onSuccess,
    onFailure: options.onFailure,
    onDismiss: options.onDismiss,
  });

  try {
    const rzp = new window.Razorpay({
      key: options.order.keyId,
      order_id: options.order.orderId,
      amount: options.order.amountInPaise,
      currency: 'INR',
      name: 'ParkMitra',
      description: options.description,
      prefill: {
        name: options.prefill.name,
        email: options.prefill.email || undefined,
        contact: options.prefill.contact || undefined,
      },
      handler: (response: RazorpaySuccessResponse) => {
        dispatcher.handleSuccess(response);
      },
      modal: {
        ondismiss: () => {
          dispatcher.handleDismiss();
        },
      },
    });

    rzp.on('payment.failed', (response: RazorpayFailureResponse) => {
      dispatcher.handleFailure(response);
    });

    rzp.open();
  } catch (err: any) {
    dispatcher.handleFailure(
      err instanceof Error ? err : new Error('Failed to initialize payment window')
    );
  }
}
