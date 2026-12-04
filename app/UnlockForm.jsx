'use client';

import { useActionState } from 'react';
import { startPayment } from '@/app/actions';

export default function UnlockForm({ workerId, s, errors, testMode }) {
  const [state, action, pending] = useActionState(startPayment, { n: 0 });
  const v = state.values || {};
  return (
    <form key={state.n} action={action} className="form unlock-form">
      <input type="hidden" name="worker_id" value={workerId} />
      {state.error && (
        <div className="notice notice-error" role="alert">
          {errors[state.error]}
          {state.detail && <p className="error-detail">Snippe: {state.detail}</p>}
        </div>
      )}
      <div className="row">
        <div className="field">
          <label htmlFor="pay-phone">{s.phone} *</label>
          <input id="pay-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder={s.phoneHint} defaultValue={v.phone} required />
        </div>
        <div className="field">
          <label htmlFor="pay-name">{s.name}</label>
          <input id="pay-name" name="name" autoComplete="name" maxLength={60} defaultValue={v.name} />
        </div>
      </div>
      <button className="btn btn-block btn-pay" type="submit" disabled={pending}>
        {pending ? s.sending : s.button}
      </button>
      <p className="muted small center">{s.networks}</p>
      <p className="muted small center">{testMode ? s.test : s.how}</p>
    </form>
  );
}
