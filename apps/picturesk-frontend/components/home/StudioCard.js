import Shot from './Shot';

export default function StudioCard({ studio }) {
  const headshots = studio.id === 'headshots';
  return (
    <article className={`pk-collection pk-collection--${studio.id}`}>
      <Shot
        src={headshots ? '/work/after-2.jpg' : '/work/after-3.jpg'}
        alt={headshots ? 'Picturesk portrait in a dark knit against a library backdrop' : 'Picturesk portrait in a casual shirt against outdoor greenery'}
        className="pk-collection__image"
        sizes="(max-width: 700px) 90vw, 45vw"
      />
      <div className="pk-collection__body">
        <span className="pk-collection__number" aria-hidden="true">{headshots ? '01 / WORK' : '02 / LIFE'}</span>
        <h3 className="pk-collection__title"><a href={studio.learn}>{studio.name}</a></h3>
        <p>{headshots ? 'A polished presence for LinkedIn, your CV, and your next chapter.' : 'Natural, personal photos for a profile that feels like you.'}</p>
        <a className="pk-btn pk-collection__cta" href={studio.href}>
          {studio.cta}<span aria-hidden="true">↗</span>
        </a>
      </div>
    </article>
  );
}
