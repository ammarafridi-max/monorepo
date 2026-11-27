import { ArrowRight, Play, Camera, Layers, ShieldCheck } from 'lucide-react';
import Shot from '../../components/v4/Shot';
import GetStartedButton from '../../components/GetStartedButton';

const benefitIcons = { selfies: Camera, quality: Layers, payment: ShieldCheck };

export default function EditorialHero({ eyebrow, titleLead, titleAccent, lede, primary, secondary, marks, portraits }) {
  return (
    <section className="pk-hero" aria-labelledby="home-hero-title">
      <div className="pk-wrap pk-hero__inner">
        <div className="pk-hero__copy">
          <p className="pk-eyebrow">{eyebrow}</p>
          <h1 className="pk-display" id="home-hero-title">
            {titleLead}{' '}<em>{titleAccent}</em>
          </h1>
          <p className="pk-lede">{lede}</p>
          <div className="pk-hero__actions">
            <GetStartedButton className="pk-btn pk-btn--primary" label={<>{primary}<ArrowRight size={18} aria-hidden="true" /></>} />
            <a className="pk-btn pk-btn--ghost" href="#how-it-works">
              <Play size={17} aria-hidden="true" />{secondary}
            </a>
          </div>
          <ul className="pk-marks" aria-label="Picturesk benefits">
            {marks.map(({ id, label }) => {
              const Icon = benefitIcons[id];
              return <li key={id}><Icon size={21} aria-hidden="true" /><span>{label}</span></li>;
            })}
          </ul>
        </div>
        <div className="pk-hero__gallery" aria-label="Three portraits from the same Picturesk sample set">
          {portraits.map((portrait, index) => (
            <Shot {...portrait} key={portrait.src} priority={index === 0}
              className={`pk-hero__shot pk-hero__shot--${index}`}
              sizes={index === 0 ? '(max-width: 700px) 48vw, (max-width: 1000px) 36vw, 340px' : '(max-width: 700px) 23vw, (max-width: 1000px) 20vw, 210px'} />
          ))}
          <p className="pk-hero__caption">Same you.<br />New possibilities.<ArrowRight size={24} aria-hidden="true" /></p>
        </div>
      </div>
    </section>
  );
}
