import Shot from '../../components/home/Shot';
import GetStartedButton from '../../components/GetStartedButton';

export default function EditorialHero({ eyebrow, titleLead, titleAccent, primary, secondary, marks = [] }) {
  return (
    <section className="pk-hero" aria-labelledby="home-hero-title">
      <div className="pk-wrap pk-hero__inner">
        <div className="pk-hero__copy">
          <p className="pk-eyebrow">{eyebrow}</p>
          <h1 className="pk-display" id="home-hero-title">
            {titleLead}
            <span className="pk-display__accent">{titleAccent}</span>
          </h1>
          <p className="pk-lede">Professional headshots and dating photos, created from your own selfies with AI.</p>

          <div className="pk-hero__actions">
            <GetStartedButton className="pk-btn pk-btn--primary" label={primary} />
            <a className="pk-btn pk-btn--ghost" href="#how-it-works">
              {secondary}
            </a>
          </div>

          <ul className="pk-marks">
            {marks.map((mark) => (
              <li className="pk-mark" key={mark.label}>
                <span className="pk-mark__label">{mark.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pk-hero__gallery">
          <Shot
            src="/work/after-2.jpg"
            alt="Picturesk portrait with a library backdrop"
            priority
            className="pk-hero__shot pk-hero__shot--lead"
            sizes="(max-width: 700px) 46vw, 34vw"
          />
          <Shot
            src="/work/after-4.jpg"
            alt="Picturesk portrait in an office"
            className="pk-hero__shot pk-hero__shot--a"
            sizes="(max-width: 700px) 25vw, 18vw"
          />
          <Shot
            src="/work/after-1.jpg"
            alt="Picturesk portrait against greenery"
            className="pk-hero__shot pk-hero__shot--b"
            sizes="(max-width: 700px) 25vw, 18vw"
          />
        </div>
      </div>
    </section>
  );
}
