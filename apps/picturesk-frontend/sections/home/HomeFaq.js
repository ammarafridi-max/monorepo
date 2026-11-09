export default function HomeFaq({ title, lede, faqs = [] }) {
  return (
    <section className="pk-section pk-faq" id="faq">
      <div className="pk-wrap pk-faq__inner">
        <header className="pk-head pk-head--stack">
          <h2 className="pk-h2">{title}</h2>
          <p className="pk-head__lede">{lede}</p>
          <p className="pk-faq__more">
            <a href="/faq">All questions</a>
          </p>
        </header>

        <div className="pk-faq__list">
          {faqs.map((item) => (
            <details className="pk-qa" key={item.q}>
              <summary className="pk-qa__q">
                <span>{item.q}</span>
                <svg className="pk-qa__mark" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M8 1v14M1 8h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </summary>
              <p className="pk-qa__a">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
