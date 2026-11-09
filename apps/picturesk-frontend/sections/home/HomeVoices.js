export default function HomeVoices({ title, lede, voices = [] }) {
  return (
    <section className="pk-section pk-voices">
      <div className="pk-wrap">
        <header className="pk-head">
          <h2 className="pk-h2">{title}</h2>
          <p className="pk-head__lede">{lede}</p>
        </header>

        <ul className="pk-voices__grid">
          {voices.map((voice) => (
            <li className="pk-voice" key={voice.name}>
              <blockquote className="pk-voice__quote">{voice.quote}</blockquote>
              <p className="pk-voice__who">
                <span className="pk-voice__name">{voice.name}</span>
                <span className="pk-voice__role">{voice.role}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
