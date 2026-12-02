'use client';

import { useActionState } from 'react';
import { workerLogin } from '@/app/actions';

export default function LoginForm({ s, errors }) {
  const [state, action, pending] = useActionState(workerLogin, { n: 0 });
  return (
    <form key={state.n} action={action} className="form">
      {state.error && <p className="notice notice-error" role="alert">{errors[state.error]}</p>}
      <div className="field">
        <label htmlFor="phone">{s.phone}</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" defaultValue={state.phone} required />
      </div>
      <div className="field">
        <label htmlFor="pin">{s.pin}</label>
        <input id="pin" name="pin" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="current-password" className="pin" required />
      </div>
      <button className="btn btn-block" type="submit" disabled={pending}>{s.button}</button>
    </form>
  );
}
