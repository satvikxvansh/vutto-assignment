import { Breakdown } from './Breakdown';
import { formatNumber, formatRupees } from './format';
import type { Estimate, Notice, PriceRange } from './types';

interface Props {
  estimate: Estimate;
  isOutdated: boolean;
}

export function EstimateResult({ estimate, isOutdated }: Props) {
  const { bike, sellingPrice, buyingPrice, breakdown, warnings, reviewReasons, rangePercent } = estimate;
  const needsReview = estimate.status === 'manual_review';
  const readyLabel = warnings.length > 0 ? 'Quote after checks' : 'Ready to quote';

  return (
    <>
      {isOutdated && (
        <p className="notice notice-info">
          You changed the details. Choose <strong>Get price</strong> again to update this price.
        </p>
      )}

      <article className="quote" data-outdated={isOutdated}>
        <p className={`ribbon ${needsReview ? 'ribbon-review' : ''}`}>
          {needsReview ? 'Needs manual review' : readyLabel}
        </p>
        <h2>
          {bike.make} {bike.model}
        </h2>
        <p className="quote-meta">
          {bike.variant}, registered {bike.registrationYear}, {formatNumber(bike.kmDriven)} km
        </p>
        <div className="prices">
          <Price label="Sell for" price={sellingPrice} />
          <Price label="Buy for up to" price={buyingPrice} />
        </div>
        <p className="quote-footer">
          {needsReview
            ? 'These prices are only a guide. Have someone review the bike before making an offer.'
            : `The likely range is ${rangePercent}% either side of the selling price.`}
        </p>
      </article>

      <Notices title="Why this needs review" items={reviewReasons} tone="error" />
      <Notices title="Check before you quote" items={warnings} tone="warning" />

      <Breakdown title="How we got the selling price" lines={breakdown.market} totalLabel="Selling price" />
      <Breakdown title="How we got the buying price" lines={breakdown.costs} totalLabel="Buy for up to" />
    </>
  );
}

function Price({ label, price }: { label: string; price: PriceRange }) {
  return (
    <div>
      <p className="price-label">{label}</p>
      <p className="price-value">{formatRupees(price.value)}</p>
      <p className="price-range">
        Likely {formatRupees(price.low)} to {formatRupees(price.high)}
      </p>
    </div>
  );
}

function Notices({ title, items, tone }: { title: string; items: Notice[]; tone: 'error' | 'warning' }) {
  if (items.length === 0) return null;
  return (
    <div className={`notice notice-${tone}`}>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item.code}>{item.message}</li>
        ))}
      </ul>
    </div>
  );
}
