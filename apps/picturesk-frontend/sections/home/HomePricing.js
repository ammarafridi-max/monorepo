import { paidTiersFor, usd } from '@travel-suite/picturesk-shared/pricing';

const NOUN = { headshots: 'headshots', dating: 'photos' };

export default function HomePricing({ title, lede, note, cta, products = [] }) {
  return (
    <section className="pk-section pk-pricing" id="pricing">
      <div className="pk-wrap">
        <header className="pk-head">
          <h2 className="pk-h2">{title}</h2>
          <p className="pk-head__lede">{lede}</p>
        </header>

        <div className="pk-pricing__grid">
          {products.map((product) => (
            <div className="pk-plans" key={product.id}>
              <h3 className="pk-plans__name">{product.name}</h3>
              <ul className="pk-plans__list">
                {paidTiersFor(product.id).map((tier) => (
                  <li className="pk-plan" key={tier.id}>
                    <span className="pk-plan__label">{tier.label}</span>
                    <span className="pk-plan__count">
                      {tier.deliverCount} {NOUN[tier.product]}
                    </span>
                    <span className="pk-plan__price">{usd(tier.priceCents)}</span>
                  </li>
                ))}
              </ul>
              <a className="pk-plans__link" href={product.learn}>
                About {product.name.toLowerCase()}
              </a>
            </div>
          ))}
        </div>

        <div className="pk-pricing__foot">
          <p className="pk-pricing__note">{note}</p>
          <a className="pk-btn pk-btn--ghost" href="/pricing">
            {cta}
          </a>
        </div>
      </div>
    </section>
  );
}
