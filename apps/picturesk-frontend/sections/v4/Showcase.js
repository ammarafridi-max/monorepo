import Shot from '../../components/v4/Shot';

export default function Showcase({ eyebrow, title, lede, sample }) {
  return (
    <section className="pk-wrap pk-sect" id="work" aria-labelledby="showcase-title">
      <div className="pk-sect__head pk-sect__head--wide">
        <div>
          <p className="pk-eyebrow">{eyebrow}</p>
          <h2 className="pk-h2" id="showcase-title">{title}</h2>
        </div>
        <p className="pk-lede">{lede}</p>
      </div>
      <div className="pk-showcase">
        <div>
          <p className="pk-showcase__label">From these selfies</p>
          <div className="pk-showcase__strip">
            {sample.before.map((shot) => (
              <Shot {...shot} key={shot.src} ratio="4 / 5" sizes="(max-width: 700px) 28vw, (max-width: 900px) 27vw, 120px" />
            ))}
          </div>
          <p className="pk-showcase__who">{sample.name}, {sample.role}</p>
          <p className="pk-showcase__story">{sample.story}</p>
          <p className="pk-showcase__used"><span>Used for</span> {sample.used}</p>
        </div>
        <div className="pk-showcase__results">
          {sample.after.map((shot) => (
            <Shot {...shot} key={shot.src} ratio="4 / 5" sizes="(max-width: 359px) calc(100vw - 72px), (max-width: 700px) 42vw, (max-width: 900px) 42vw, 185px" />
          ))}
        </div>
      </div>
    </section>
  );
}
