import GetStartedButton from '../../components/GetStartedButton';

export default function HomeClose({ title, lede, cta }) {
  return (
    <section className="pk-close">
      <div className="pk-wrap pk-close__inner">
        <h2 className="pk-close__title">{title}</h2>
        <p className="pk-close__lede">{lede}</p>
        <GetStartedButton className="pk-btn pk-btn--invert" label={cta} />
      </div>
    </section>
  );
}
