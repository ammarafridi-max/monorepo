import { paidTiersFor, usd } from '@travel-suite/picturesk-shared/pricing';
import { ArrowRight } from 'lucide-react';

export default function HomePricing() {
  return (
    <section className="pk-pricing" id="pricing" aria-labelledby="home-pricing-title">
      <p className="pk-eyebrow">Professional headshots</p>
      <h2 className="pk-h2" id="home-pricing-title">Simple, one-time pricing.</h2>
      <ul className="pk-plans">
        {paidTiersFor('headshots').map((tier) => (
          <li className={`pk-plan${tier.popular ? ' pk-plan--popular' : ''}`} key={tier.id}>
            {tier.popular && <span className="pk-plan__badge">Popular</span>}
            <h3>{tier.label}</h3><p className="pk-plan__price">{usd(tier.priceCents)}</p>
            <p className="pk-plan__count">{tier.deliverCount} photos</p>
          </li>
        ))}
      </ul>
      <a className="pk-text-link" href="/pricing">All plans, dating photos & free tiers<ArrowRight size={15} aria-hidden="true" /></a>
    </section>
  );
}
