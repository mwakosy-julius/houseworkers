import { getT, tsh } from '@/lib/i18n';
import { PRICE, ACCESS_HOURS, paymentMode } from '@/lib/payments';
import UnlockForm from './UnlockForm';

// Server component: the "pay to see contacts" card.
export default async function UnlockBox({ next }) {
  const { t } = await getT();
  const price = tsh(PRICE);
  return (
    <div className="unlock">
      <div className="unlock-head">
        <span className="lock-icon" aria-hidden>🔒</span>
        <div>
          <h2>{t.lock_title}</h2>
          <p className="muted">{t.lock_text(price, ACCESS_HOURS)}</p>
        </div>
      </div>
      <UnlockForm
        next={next}
        testMode={paymentMode() === 'test'}
        errors={t.pay_errors}
        s={{
          phone: t.lock_phone,
          phoneHint: t.lock_phone_hint,
          name: t.lock_name,
          networks: t.lock_networks,
          button: t.lock_btn(price),
          sending: t.lock_sending,
          how: t.lock_how,
          test: t.lock_test,
        }}
      />
    </div>
  );
}
