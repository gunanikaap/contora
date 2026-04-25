import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { publicApi } from '../../api/public.js';
import ShareChrome from '../../components/ShareChrome.jsx';
import Spinner from '../../components/ui/Spinner.jsx';

export default function QuoteShare() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    publicApi
      .getQuote(token)
      .then((res) => { if (!cancelled) setData(res.data); })
      .catch((err) => {
        if (cancelled) return;
        if (err.response?.status === 404) setNotFound(true);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  if (loading) {
    return (
      <ShareChrome>
        <div className="flex items-center justify-center py-32">
          <Spinner label="Reading the quote" />
        </div>
      </ShareChrome>
    );
  }

  if (notFound || !data) {
    return (
      <ShareChrome>
        <div className="max-w-[600px] mx-auto px-5 md:px-8 py-20 text-center">
          <h1 className="font-display font-light text-[32px] text-prose-primary tracking-[-0.01em] leading-[1.1] mb-4">
            This link is no longer active.
          </h1>
          <p className="font-display italic text-body-l text-prose-secondary">
            The owner may have revoked it.
          </p>
        </div>
      </ShareChrome>
    );
  }

  const { quote, ownerDisplayName } = data;
  const attributionParts = [];
  if (quote.speaker) attributionParts.push(quote.speaker);
  if (quote.workTitle) attributionParts.push(quote.workTitle);
  if (quote.context) attributionParts.push(quote.context);
  const attribution = attributionParts.length > 0 ? `— ${attributionParts.join(', ')}` : null;

  return (
    <ShareChrome>
      <div className="max-w-[720px] mx-auto px-5 md:px-8 py-16 md:py-20 space-y-12">
        <header>
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
            A line {ownerDisplayName} saved
          </p>
          <h1 className="font-display font-light text-[28px] md:text-[36px] text-prose-primary tracking-[-0.01em] leading-[1.15]">
            From their archive
          </h1>
        </header>

        <blockquote className="pl-6 border-l-2 border-lavender space-y-4">
          <p className="font-display italic font-light text-[20px] md:text-[28px] leading-[1.4] text-prose-primary whitespace-pre-wrap">
            {quote.text}
          </p>
          {attribution && (
            <p className="text-[13px] text-prose-secondary tracking-[0.03em] font-body">
              {attribution}
            </p>
          )}
        </blockquote>
      </div>
    </ShareChrome>
  );
}
