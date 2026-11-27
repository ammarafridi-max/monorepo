import StudioCard from '../../components/home/StudioCard';

export default function StudioPicker({ items }) {
  return (
    <section className="pk-wrap pk-collections" id="studios" aria-label="Choose your photography collection">
      {items.map((studio) => <StudioCard key={studio.id} studio={studio} />)}
    </section>
  );
}
