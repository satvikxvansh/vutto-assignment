import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, getCatalog, getEstimate } from './api';
import { BikeForm } from './BikeForm';
import { EstimateResult } from './EstimateResult';
import type { Catalog, Estimate, EstimateRequest } from './types';

interface Props {
  token: string;
  onSessionExpired: () => void;
}

export function EstimatorPage({ token, onSessionExpired }: Props) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [isPricing, setIsPricing] = useState(false);
  /** True when the form no longer matches the price on screen. */
  const [isOutdated, setIsOutdated] = useState(false);
  const changedWhilePricing = useRef(false);
  const resultRef = useRef<HTMLElement>(null);

  const handleError = (caught: unknown) => {
    const apiError = caught as ApiError;
    if (apiError.status === 401) onSessionExpired();
    else setError(apiError);
  };

  const loadCatalog = useCallback(() => {
    setError(null);
    getCatalog(token).then(setCatalog, handleError);
  }, [token]);

  useEffect(loadCatalog, [loadCatalog]);

  const handleSubmit = async (bike: EstimateRequest) => {
    changedWhilePricing.current = false;
    setIsPricing(true);
    setError(null);
    try {
      setEstimate(await getEstimate(token, bike));
      setIsOutdated(changedWhilePricing.current);
      // The button is at the end of a long form, so bring the price into view.
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ block: 'start' }));
    } catch (caught) {
      handleError(caught);
    } finally {
      setIsPricing(false);
    }
  };

  if (!catalog) {
    return (
      <main className="page-message">
        {error ? (
          <>
            <p role="alert">{error.message}</p>
            <button type="button" className="button" onClick={loadCatalog}>
              Try again
            </button>
          </>
        ) : (
          <p role="status">Loading bikes…</p>
        )}
      </main>
    );
  }

  // Field errors are shown beside each field.
  const generalError = error && Object.keys(error.fields).length === 0 ? error.message : '';

  return (
    <main className="estimator">
      <BikeForm
        catalog={catalog}
        fieldErrors={error?.fields ?? {}}
        isPricing={isPricing}
        onChange={() => {
          changedWhilePricing.current = true;
          setIsOutdated(true);
        }}
        onSubmit={handleSubmit}
      />
      <section className="result" ref={resultRef} aria-live="polite" aria-label="Price">
        {generalError && (
          <p className="notice notice-error" role="alert">
            {generalError}
          </p>
        )}
        {estimate ? (
          <EstimateResult estimate={estimate} isOutdated={isOutdated} />
        ) : (
          !generalError && (
            <div className="empty">
              <h2>The price will appear here</h2>
              <p>
                Fill in the bike's details and choose <strong>Get price</strong>. You will see what it can sell for, the
                most to pay for it, and how each detail changed the price.
              </p>
            </div>
          )
        )}
      </section>
    </main>
  );
}
