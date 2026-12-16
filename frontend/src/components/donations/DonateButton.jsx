import { useState } from 'react';
import './donations.css';

const TIERS = {
  once: [
    { cents: 500, label: 'Coffee', url: import.meta.env.VITE_STRIPE_ONCE_5 || '' },
    { cents: 1000, label: 'Supporter', url: import.meta.env.VITE_STRIPE_ONCE_10 || '' },
    { cents: 2500, label: 'Builder', url: import.meta.env.VITE_STRIPE_ONCE_25 || '' },
    { cents: 5000, label: 'Patron', url: import.meta.env.VITE_STRIPE_ONCE_50 || '' },
  ],
  monthly: [
    { cents: 500, label: 'Coffee / mo', url: import.meta.env.VITE_STRIPE_MONTHLY_5 || '' },
    { cents: 1000, label: 'Supporter / mo', url: import.meta.env.VITE_STRIPE_MONTHLY_10 || '' },
  ],
};

function formatMoney(cents) {
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;
}

export default function DonateButton() {
  const [frequency, setFrequency] = useState('once');
  const [selectedCents, setSelectedCents] = useState(1000);
  const [notice, setNotice] = useState('');

  const configuredOnce = TIERS.once.filter((t) => Boolean(t.url));
  const configuredMonthly = TIERS.monthly.filter((t) => Boolean(t.url));
  const anyConfigured = configuredOnce.length > 0 || configuredMonthly.length > 0;
  const activeTiers = frequency === 'monthly' ? configuredMonthly : configuredOnce;
  const selected = activeTiers.find((t) => t.cents === selectedCents) || activeTiers[0] || null;

  const handleDonate = () => {
    setNotice('');
    if (!selected?.url) {
      setNotice("That donation link isn't configured yet.");
      return;
    }
    window.open(selected.url, '_blank', 'noopener,noreferrer');
  };

  if (!anyConfigured) {
    return (
      <div className="card donate-panel">
        <h3>Support BenchRig</h3>
        <p className="muted">Donations aren&apos;t set up yet.</p>
        <div className="donate-setup">
          <p>
            BenchRig is built and maintained by a small, independent team in our own time, and we
            keep it completely free and ad-free. A donation — however small — genuinely means a lot:
            it helps cover hosting, lets us spend more hours building new diagnostics, and keeps the
            platform growing for everyone. Thank you for even considering it. ♥
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card donate-panel">
      <h3>Support BenchRig</h3>
      <p className="muted">
        BenchRig runs entirely in your browser. Donations keep it independent and ad-free.
      </p>

      {configuredOnce.length > 0 && configuredMonthly.length > 0 ? (
        <div className="donate-freq" role="tablist" aria-label="Donation frequency">
          <button
            type="button"
            className={`df ${frequency === 'once' ? 'on' : ''}`}
            onClick={() => setFrequency('once')}
          >
            One-time
          </button>
          <button
            type="button"
            className={`df ${frequency === 'monthly' ? 'on' : ''}`}
            onClick={() => setFrequency('monthly')}
          >
            Monthly
          </button>
        </div>
      ) : null}

      <div className="donate-amounts">
        {activeTiers.map((t) => (
          <button
            key={t.cents}
            type="button"
            className={`da ${selected?.cents === t.cents ? 'on' : ''}`}
            onClick={() => setSelectedCents(t.cents)}
          >
            <span className="da-amt">{formatMoney(t.cents)}</span>
            {t.label ? <span className="da-label">{t.label}</span> : null}
          </button>
        ))}
      </div>

      <button type="button" className="btn btn-primary donate-go" onClick={handleDonate}>
        Donate {selected ? formatMoney(selected.cents) : ''}
        {frequency === 'monthly' ? ' / month' : ''}
      </button>

      {notice ? <p className="validation-message donate-err">{notice}</p> : null}

      <p className="muted donate-secure">
        🔒 Payments are processed securely by <b>Stripe</b>. No account required, and BenchRig
        never sees your card details.
      </p>
    </div>
  );
}
