import { Upload, SlidersHorizontal, Image as ImageIcon, ArrowRight } from 'lucide-react';

const defaultIcons = [Upload, SlidersHorizontal, ImageIcon];

export default function Steps({ title, lede, steps, id = 'how-it-works', headingId = 'steps-title', icons = defaultIcons }) {
  return (
    <section className="pk-process" id={id} aria-labelledby={headingId}>
      <header>
        <h2 className="pk-h2" id={headingId}>{title}</h2>
        <p className="pk-section-lede">{lede}</p>
      </header>
      <ol className="pk-steps">
        {steps.map((step, i) => {
          const Icon = icons[i];
          return (
            <li key={step.title}>
              <div className="pk-step__top"><Icon size={24} strokeWidth={1.5} aria-hidden="true" />{i < steps.length - 1 && <ArrowRight className="pk-step__arrow" size={20} aria-hidden="true" />}</div>
              <h3>{i + 1}. {step.title}</h3>
              <p>{step.body}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
