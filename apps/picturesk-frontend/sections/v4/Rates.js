import { tiersFor, fromPriceFor, isFreeTier, usd, queueLabel } from '@travel-suite/picturesk-shared/pricing';
import { Check, ArrowRight } from 'lucide-react';
import { planNotes } from '../../data/landing';

const NOUN = { headshots: 'headshots', dating: 'photos' };
const LOOK_NOUN = { headshots: 'background', dating: 'scene' };

const optionLabel = (n, noun) => (n == null ? `All ${noun} options` : `${n} ${noun} option${n === 1 ? '' : 's'}`);

const includesFor = (tier) => [
  `${tier.deliverCount} ${NOUN[tier.product]}`,
  optionLabel(tier.attireCount, 'outfit'),
  optionLabel(tier.lookCount, LOOK_NOUN[tier.product]),
  queueLabel(tier.priority),
];

export default function Rates({ eyebrow, title, lede, cta, product = 'headshots', href, related = [], tone = 'warm', headingId = 'rates-title' }) {
  const tiers = tiersFor(product);
  const from = fromPriceFor(product);
  return (
    <section className="pk-wrap pk-sect" id={product === 'headshots' ? 'pricing' : `pricing-${product}`} aria-labelledby={headingId}>
      <div className={`pk-rates${tone === 'dark' ? ' pk-rates--dark' : ''}`}>
        <div className="pk-sect__head">
          <p className="pk-eyebrow">{eyebrow}</p>
          <h2 className="pk-h2" id={headingId}>{title}</h2>
          <p className="pk-lede">{lede}</p>
        </div>
        <ul className="pk-ladder">
          {tiers.map((tier) => {
            const notes = planNotes[tier.id] ?? {};
            return (
              <li key={tier.id}>
                <a className={`pk-rate${tier.popular ? ' pk-rate--on' : ''}`} href={`${href}?tier=${tier.id}`}
                   aria-label={`Choose ${tier.label}, ${isFreeTier(tier) ? 'free' : usd(tier.priceCents)}`}>
                  {tier.popular && <span className="pk-rate__badge">Most popular</span>}
                  {isFreeTier(tier) && <span className="pk-rate__badge pk-rate__badge--free">Once per account</span>}
                  <span className="pk-rate__name">{tier.label}</span>
                  <span className="pk-rate__price">{isFreeTier(tier) ? '$0' : usd(tier.priceCents)}</span>
                  <ul className="pk-rate__list">
                    {includesFor(tier).map((item) => (
                      <li key={item}><Check size={15} aria-hidden="true" /><span>{item}</span></li>
                    ))}
                  </ul>
                  {notes.best && <span className="pk-rate__best">{notes.best}</span>}
                </a>
              </li>
            );
          })}
        </ul>
        <div className="pk-rates__actions">
          <a className={`pk-btn ${tone === 'dark' ? 'pk-btn--light' : 'pk-btn--primary'}`} href={href}>
            {cta}<span className="pk-btn__price">from ${from}</span><ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <p className="pk-fine">
          You pay on Stripe. Refunded automatically if a run fails, and refunded in full if the set does not
          look like you (tell us within 3 days). See our <a href="/terms">Terms</a> and{' '}
          <a href="/refunds">Refund Policy</a>.
        </p>
        {related.length > 0 && (
          <p className="pk-fine">
            {related.map((r, i) => (
              <span key={r.href}>
                {i > 0 && ' '}
                {r.before}
                <a href={r.href}>{r.label}</a>
                {r.after}
              </span>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}
