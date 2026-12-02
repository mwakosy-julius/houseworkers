'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

// Checks the payment every 3 seconds and refreshes the page once it finishes.
export default function PayStatus({ id, createdAt, slowText, retryText, next }) {
  const router = useRouter();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/pay/${id}`, { cache: 'no-store' });
        const data = await res.json();
        if (!stopped && data.status && data.status !== 'pending') {
          stopped = true;
          router.refresh();
          return;
        }
      } catch {}
      if (!stopped) setSlow(Date.now() - createdAt > 120_000);
    };
    const timer = setInterval(tick, 3000);
    tick();
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [id, createdAt, router]);

  if (!slow) return null;
  return (
    <div className="slow">
      <p className="muted small">{slowText}</p>
      <a href={next} className="btn btn-outline btn-sm">{retryText}</a>
    </div>
  );
}
