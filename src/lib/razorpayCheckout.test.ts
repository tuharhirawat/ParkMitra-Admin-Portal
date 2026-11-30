import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRazorpayOutcomeDispatcher } from './razorpayCheckout';

test('createRazorpayOutcomeDispatcher ensures onSuccess runs once and blocks later dismiss or failure', () => {
  const calls: string[] = [];
  const dispatcher = createRazorpayOutcomeDispatcher({
    onSuccess: (payload) => {
      calls.push(`success:${payload.razorpay_payment_id}`);
    },
    onFailure: () => {
      calls.push('failure');
    },
    onDismiss: () => {
      calls.push('dismiss');
    },
  });

  dispatcher.handleSuccess({
    razorpay_order_id: 'order_1',
    razorpay_payment_id: 'pay_1',
    razorpay_signature: 'sig_1',
  });
  // Late dismiss or duplicate success from Razorpay modal must be ignored
  dispatcher.handleDismiss();
  dispatcher.handleFailure({ error: { code: 'BAD_REQUEST_ERROR' } });
  dispatcher.handleSuccess({
    razorpay_order_id: 'order_1',
    razorpay_payment_id: 'pay_2',
    razorpay_signature: 'sig_2',
  });

  assert.deepEqual(calls, ['success:pay_1']);
  assert.equal(dispatcher.isSettled(), true);
});

test('createRazorpayOutcomeDispatcher ensures onFailure runs once and blocks later dismiss', () => {
  const calls: string[] = [];
  const dispatcher = createRazorpayOutcomeDispatcher({
    onSuccess: () => {
      calls.push('success');
    },
    onFailure: () => {
      calls.push('failure');
    },
    onDismiss: () => {
      calls.push('dismiss');
    },
  });

  dispatcher.handleFailure({ error: { description: 'Card declined' } });
  dispatcher.handleDismiss();
  dispatcher.handleSuccess({
    razorpay_order_id: 'order_1',
    razorpay_payment_id: 'pay_1',
    razorpay_signature: 'sig_1',
  });

  assert.deepEqual(calls, ['failure']);
});

test('createRazorpayOutcomeDispatcher fires onDismiss when modal is closed without payment', () => {
  const calls: string[] = [];
  const dispatcher = createRazorpayOutcomeDispatcher({
    onSuccess: () => {
      calls.push('success');
    },
    onFailure: () => {
      calls.push('failure');
    },
    onDismiss: () => {
      calls.push('dismiss');
    },
  });

  dispatcher.handleDismiss();
  dispatcher.handleDismiss();

  assert.deepEqual(calls, ['dismiss']);
});
