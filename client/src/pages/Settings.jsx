import { useState } from 'react';
import { exportApi } from '../api/exportApi.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';

const CATEGORIES = [
  {
    key: 'watchlist',
    label: 'Watchlist',
    description: 'Saved-for-later entries across films, series, anime, and books.',
  },
  {
    key: 'watched',
    label: 'Watched',
    description: 'Everything you’ve marked as consumed, across every type.',
  },
  {
    key: 'ratings',
    label: 'Ratings',
    description: 'Your star ratings and the diary notes paired with them.',
  },
  {
    key: 'quotes',
    label: 'Quotes',
    description: 'Favourite lines saved from works in your library.',
  },
];

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function Settings() {
  const [busyKey, setBusyKey] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  async function handleDownload(category, format) {
    const key = `${category}:${format}`;
    setBusyKey(key);
    setError(null);
    setSuccess(null);
    try {
      const response = await exportApi.download({ category, format });
      const filename = `cineverse-${category}-${todayIso()}.${format}`;
      triggerDownload(response.data, filename);
      setSuccess(`Downloaded ${filename}`);
    } catch {
      setError(`Could not download ${category} as ${format}. Try again.`);
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="max-w-[900px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <section className="mb-10 md:mb-12">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
          Your account
        </p>
        <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em] mb-3">
          Settings
        </h1>
        <p className="font-display italic text-body-l text-prose-secondary max-w-[560px]">
          Your archive, yours to keep. Take a copy when you want one.
        </p>
      </section>

      <Card padding="lg">
        <div className="space-y-5">
          <div>
            <h2 className="font-display italic text-[22px] leading-[1.3] text-prose-primary">
              Export your library
            </h2>
            <p className="text-[13px] text-prose-secondary tracking-[0.03em] font-body mt-2 max-w-[560px]">
              Each category downloads as JSON (lossless, full record) or CSV
              (flat, spreadsheet-friendly). Line breaks in notes and quotes
              survive the round trip.
            </p>
          </div>

          {error && (
            <p className="text-[13px] text-state-danger font-body italic">{error}</p>
          )}
          {success && !error && (
            <p className="text-[13px] text-state-success font-body italic">{success}</p>
          )}

          <ul className="divide-y divide-border-subtle">
            {CATEGORIES.map((c) => (
              <li
                key={c.key}
                className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-display text-[16px] text-prose-primary leading-tight">
                    {c.label}
                  </p>
                  <p className="text-[12px] text-prose-tertiary font-body mt-1">
                    {c.description}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDownload(c.key, 'json')}
                    disabled={busyKey !== null}
                  >
                    {busyKey === `${c.key}:json` ? '…' : 'JSON'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDownload(c.key, 'csv')}
                    disabled={busyKey !== null}
                  >
                    {busyKey === `${c.key}:csv` ? '…' : 'CSV'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </div>
  );
}
