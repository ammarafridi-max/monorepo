import { BriefcaseBusiness, Heart, ArrowRight } from 'lucide-react';
import Shot from '../v4/Shot';

export default function StudioCard({ studio }) {
  const Icon = studio.id === 'headshots' ? BriefcaseBusiness : Heart;
  return (
    <article className={`pk-collection pk-collection--${studio.id}`}>
      <Shot {...studio.image} className="pk-collection__image" sizes="(max-width: 359px) calc(100vw - 32px), (max-width: 700px) calc(100vw - 40px), (max-width: 900px) 44vw, (max-width: 1280px) 23vw, 280px" />
      <div className="pk-collection__body">
        <Icon className="pk-collection__icon" size={27} strokeWidth={1.5} aria-hidden="true" />
        <h2><a href={studio.learn}>{studio.name}</a></h2>
        <p>{studio.body}</p>
        <a className="pk-btn pk-btn--light" href={studio.href}>{studio.cta}<ArrowRight size={16} aria-hidden="true" /></a>
      </div>
    </article>
  );
}
