export default function HomeProcess({ title, lede, steps = [] }) {
  return (
    <section className="pk-section pk-process" id="how-it-works">
      <div className="pk-wrap">
        <header className="pk-head">
          <h2 className="pk-h2">{title}</h2>
          <p className="pk-head__lede">{lede}</p>
        </header>

        <ol className="pk-steps">
          {steps.map((step, i) => (
            <li className="pk-step" key={step.title}>
              <span className="pk-step__num" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="pk-step__title">{step.title}</h3>
              <p className="pk-step__body">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
