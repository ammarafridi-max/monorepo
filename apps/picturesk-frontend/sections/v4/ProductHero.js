import { ArrowRight, Check } from 'lucide-react';
import Shot from '../../components/v4/Shot';

export default function ProductHero({ eyebrow, title, lede, promises, cta, href, from, shots, index, indexNote }) {
  const visual = shots || index;
  return (
    <section className={`pk-phero${visual ? '' : ' pk-phero--plain'}`} aria-labelledby="product-hero-title">
      <div className="pk-wrap pk-phero__inner">
        <div>
          <p className="pk-eyebrow">{eyebrow}</p>
          <h1 className="pk-display" id="product-hero-title">{title}</h1>
          <p className="pk-lede">{lede}</p>
          <div className="pk-actions">
            <a className="pk-btn pk-btn--primary" href={href}>
              {cta}<span className="pk-btn__price">from ${from}</span><ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
          <ul className="pk-promises">
            {promises.map((promise) => (
              <li key={promise}><Check size={17} aria-hidden="true" /><span>{promise}</span></li>
            ))}
          </ul>
        </div>

        {!visual ? null : shots ? (
          <div className="pk-phero__gallery">
            {shots.map((shot, i) => (
              <Shot {...shot} key={shot.src} priority className={`pk-phero__shot pk-phero__shot--${i}`}
                sizes={i === 0 ? '(max-width: 700px) 33vw, (max-width: 900px) 31vw, 360px' : '(max-width: 700px) 33vw, (max-width: 900px) 31vw, 235px'} />
            ))}
          </div>
        ) : (
          <div className="pk-index">
            {index.map((item) => (
              <div className="pk-index__row" key={item.label}>
                <span className="pk-index__swatch" style={{ background: item.swatch }} aria-hidden="true" />
                <span>
                  <span className="pk-index__label">{item.label}</span>
                  <span className="pk-index__note">{item.description}</span>
                </span>
              </div>
            ))}
            {indexNote && <p className="pk-index__more">{indexNote}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
