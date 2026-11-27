import { Search, User, Tag, RotateCcw } from 'lucide-react';

const icons = { screen: Search, face: User, price: Tag, refund: RotateCcw };

export default function Reasons({ eyebrow, title, lede, reasons }) {
  return (
    <section className="pk-wrap pk-sect" id="why" aria-labelledby="reasons-title">
      <div className="pk-sect__head pk-sect__head--wide">
        <div>
          <p className="pk-eyebrow">{eyebrow}</p>
          <h2 className="pk-h2" id="reasons-title">{title}</h2>
        </div>
        <p className="pk-lede">{lede}</p>
      </div>
      <ul className="pk-reasons">
        {reasons.map((reason) => {
          const Icon = icons[reason.icon];
          return (
            <li className="pk-reason" key={reason.title}>
              {Icon && <Icon className="pk-reason__icon" size={40} strokeWidth={1.5} aria-hidden="true" />}
              <h3>{reason.title}</h3>
              <p>{reason.body}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
