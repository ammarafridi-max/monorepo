import Shot from '../../components/home/Shot';

export default function HomeGallery({ title, lede, sourceLabel, resultLabel, before = [], after = [], credit }) {
  return (
    <section className="pk-section pk-gallery" id="work">
      <div className="pk-wrap">
        <header className="pk-head">
          <h2 className="pk-h2">{title}</h2>
          <p className="pk-head__lede">{lede}</p>
        </header>

        <div className="pk-gallery__grid">
          <div className="pk-gallery__source">
            <h3 className="pk-gallery__label">{sourceLabel}</h3>
            <div className="pk-strip">
              {before.map((src, i) => (
                <Shot
                  key={src}
                  src={src}
                  alt={`Phone selfie ${i + 1} used as input`}
                  className="pk-strip__shot"
                  ratio="3 / 4"
                  sizes="(max-width: 900px) 28vw, 120px"
                />
              ))}
            </div>
          </div>

          <div className="pk-gallery__result">
            <h3 className="pk-gallery__label">{resultLabel}</h3>
            <div className="pk-results">
              {after.map((src, i) => (
                <Shot
                  key={src}
                  src={src}
                  alt={`Headshot ${i + 1} generated from those selfies`}
                  className="pk-results__shot"
                  sizes="(max-width: 900px) 44vw, 24vw"
                />
              ))}
            </div>
          </div>
        </div>

        <p className="pk-gallery__credit">{credit}</p>
      </div>
    </section>
  );
}
