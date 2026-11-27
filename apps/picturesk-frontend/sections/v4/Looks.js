import Shot from '../../components/v4/Shot';

export default function Looks({ eyebrow, title, lede, looks, note }) {
  return (
    <section className="pk-wrap pk-sect" aria-labelledby="looks-title">
      <div className="pk-sect__head pk-sect__head--wide">
        <div>
          <p className="pk-eyebrow">{eyebrow}</p>
          <h2 className="pk-h2" id="looks-title">{title}</h2>
        </div>
        <p className="pk-lede">{lede}</p>
      </div>
      <ul className="pk-looks">
        {looks.map((look) => (
          <li className="pk-look" key={look.id}>
            <Shot src={look.image} alt={`${look.label} backdrop`} ratio="4 / 5" sizes="(max-width: 359px) calc(100vw - 32px), (max-width: 700px) 44vw, 200px" />
            <h3>{look.label}</h3>
            <p>{look.description}</p>
          </li>
        ))}
      </ul>
      {note && <p className="pk-looks__note">{note}</p>}
    </section>
  );
}
