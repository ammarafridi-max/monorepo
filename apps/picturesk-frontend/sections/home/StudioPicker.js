import StudioCard from '../../components/home/StudioCard';

export default function StudioPicker({ items = [] }) {
  return (
    <section className="pk-section pk-studios" id="studios" aria-labelledby="home-collections-title">
      <div className="pk-wrap">
        <header className="pk-head">
          <div>
            <p className="pk-eyebrow">Choose your collection</p>
            <h2 className="pk-h2" id="home-collections-title">Find the right photos for you.</h2>
          </div>
          <p className="pk-head__lede">For your next opportunity. Or your next connection.</p>
        </header>

        <div className="pk-studios__grid">
          {items.map((studio) => (
            <StudioCard key={studio.id} studio={studio} />
          ))}
        </div>
      </div>
    </section>
  );
}
