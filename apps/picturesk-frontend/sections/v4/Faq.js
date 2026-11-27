export default function Faq({ title, lede, faqs, split = false, id = 'faq', headingId = 'faq-title', moreHref = '/faq', moreLabel = 'More questions? Visit our FAQ.' }) {
  if (split) {
    return (
      <section className="pk-faq pk-faq--split" id={id} aria-labelledby={headingId}>
        <div>
          <h2 className="pk-h2" id={headingId}>{title}</h2>
          {lede && <p className="pk-lede">{lede}</p>}
        </div>
        <div>
          <div className="pk-faq__list">
            {faqs.map(({ q, a }) => (
              <details className="pk-qa" key={q}>
                <summary><span>{q}</span><span className="pk-qa__mark" aria-hidden="true">+</span></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
          {moreHref && <a className="pk-text-link" href={moreHref}>{moreLabel}</a>}
        </div>
      </section>
    );
  }

  return (
    <section className="pk-faq" id={id} aria-labelledby={headingId}>
      <h2 className="pk-h2" id={headingId}>{title}</h2>
      <div className="pk-faq__list">
        {faqs.map(({ q, a }) => (
          <details className="pk-qa" key={q}>
            <summary><span>{q}</span><span className="pk-qa__mark" aria-hidden="true">+</span></summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
      {moreHref && <a className="pk-text-link" href={moreHref}>{moreLabel}</a>}
    </section>
  );
}
