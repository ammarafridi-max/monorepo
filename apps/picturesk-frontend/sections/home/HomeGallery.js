import { ArrowRight } from 'lucide-react';
import Shot from '../../components/v4/Shot';

function PhotoSet({ photos, label, type }) {
  return (
    <div className={`pk-proof__set pk-proof__set--${type}`}>
      <div className="pk-proof__photos">
        {photos.map((photo) => <Shot {...photo} key={photo.src} ratio="4 / 5" sizes="(max-width: 700px) 27vw, (max-width: 900px) 13vw, 120px" />)}
      </div>
      <p className="pk-proof__label">{label}</p>
    </div>
  );
}

export default function HomeGallery({ title, before, after, credit }) {
  return (
    <section className="pk-wrap pk-proof" id="work" aria-labelledby="home-proof-title">
      <div className="pk-proof__band">
        <h2 className="pk-h2" id="home-proof-title">{title}</h2>
        <div className="pk-proof__comparison">
          <PhotoSet photos={before} label="Your selfies" type="before" />
          <ArrowRight className="pk-proof__arrow" size={28} aria-hidden="true" />
          <PhotoSet photos={after} label="Your AI photos" type="after" />
        </div>
      </div>
      <p className="pk-proof__credit">{credit}</p>
    </section>
  );
}
