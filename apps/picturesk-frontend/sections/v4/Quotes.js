export default function Quotes({ eyebrow, title, lede, quotes }) {
  return (
    <section className="pk-wrap pk-sect" id="testimonials" aria-labelledby="quotes-title">
      <div className="pk-sect__head pk-sect__head--wide">
        <div>
          <p className="pk-eyebrow">{eyebrow}</p>
          <h2 className="pk-h2" id="quotes-title">{title}</h2>
        </div>
        <p className="pk-lede">{lede}</p>
      </div>
      <ul className="pk-quotes">
        {quotes.map((quote) => (
          <li className="pk-quote" key={quote.name}>
            <blockquote>{quote.quote}</blockquote>
            <p className="pk-quote__who">{quote.name}<span>{quote.role}</span></p>
          </li>
        ))}
      </ul>
    </section>
  );
}
