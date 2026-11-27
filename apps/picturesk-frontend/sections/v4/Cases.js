import { ArrowUpRight } from 'lucide-react';

export default function Cases({ eyebrow, title, lede, cases }) {
  return (
    <section className="pk-wrap pk-sect" aria-labelledby="cases-title">
      <div className="pk-sect__head pk-sect__head--wide">
        <div>
          <p className="pk-eyebrow">{eyebrow}</p>
          <h2 className="pk-h2" id="cases-title">{title}</h2>
        </div>
        <p className="pk-lede">{lede}</p>
      </div>
      <ul className="pk-cases">
        {cases.map((item) => (
          <li className="pk-case" key={item.title}>
            <h3>
              {item.href
                ? <a href={item.href}>{item.title}<ArrowUpRight size={15} aria-hidden="true" /></a>
                : item.title}
            </h3>
            <p>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
