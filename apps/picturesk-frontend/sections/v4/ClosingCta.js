import { ArrowRight } from 'lucide-react';
import GetStartedButton from '../../components/GetStartedButton';
import Shot from '../../components/v4/Shot';

export default function ClosingCta({ title, lede, cta, image, href, from, headingId = 'close-title' }) {
  const label = <>{cta}{from ? <span className="pk-btn__price">from ${from}</span> : null}<ArrowRight size={16} aria-hidden="true" /></>;
  return (
    <section className={`pk-close${image ? '' : ' pk-close--solo'}`} aria-labelledby={headingId}>
      {image && <Shot {...image} className="pk-close__image" sizes="(max-width: 359px) calc(100vw - 32px), (max-width: 700px) calc(100vw - 40px), (max-width: 900px) 44vw, (max-width: 1280px) 24vw, 300px" />}
      <div className="pk-close__copy">
        <h2 className="pk-h2" id={headingId}>{title}</h2>
        <p>{lede}</p>
        {href
          ? <a className="pk-btn pk-btn--light" href={href}>{label}</a>
          : <GetStartedButton className="pk-btn pk-btn--light" label={label} />}
      </div>
    </section>
  );
}
