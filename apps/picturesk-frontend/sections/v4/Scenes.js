export default function Scenes({ eyebrow, title, lede, scenes, note }) {
  return (
    <section className="pk-wrap pk-sect" id="scenes" aria-labelledby="scenes-title">
      <div className="pk-sect__head pk-sect__head--wide">
        <div>
          <p className="pk-eyebrow">{eyebrow}</p>
          <h2 className="pk-h2" id="scenes-title">{title}</h2>
        </div>
        <p className="pk-lede">{lede}</p>
      </div>
      <ul className="pk-scenes">
        {scenes.map((scene) => (
          <li className="pk-scene" key={scene.id}>
            <span className="pk-scene__swatch" style={{ background: scene.swatch }} aria-hidden="true" />
            <div>
              <h3>{scene.label}</h3>
              <p>{scene.description}</p>
            </div>
          </li>
        ))}
      </ul>
      {note && <p className="pk-scenes__note">{note}</p>}
    </section>
  );
}
