import Image from 'next/image';
import Container from './Container';
import { services, tools } from '../data/services';

export default function Footer({ v4 = false }) {
  return (
    <footer className={`footer${v4 ? ' footer--v4' : ''}`}>
      <Container className="footer__inner">
        <div className="footer__brand">
          <Image className="footer__logo" src={v4 ? '/wordmark-v4-light.png' : '/wordmark-light.png'} alt="Picturesk.ai" width={750} height={136} />
          <p className="footer__tag">Headshots and dating photos from your selfies.</p>
        </div>

        <nav className="footer__cols" aria-label="Footer">
          {[...services, ...tools].map((group) => (
            <div className="footer__col" key={group.id}>
              <p className="footer__coltitle">{group.label}</p>
              {group.pages.map((p) => (
                <a href={p.href} key={p.href}>
                  {p.label}
                </a>
              ))}
            </div>
          ))}
          <div className="footer__col">
            <p className="footer__coltitle">Support</p>
            <a href="/pricing">Pricing</a>
            <a href="/faq">FAQ</a>
            <a href="/contact">Contact</a>
            {v4 && <a href="/blog">Blog</a>}
            <a href="/login">Log in</a>
          </div>

          <div className="footer__col">
            <p className="footer__coltitle">Legal</p>
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/refunds">Refunds</a>
          </div>
        </nav>

        <p className="footer__legal">
          <span>© 2026 Picturesk.ai</span>
          <a href="mailto:info@picturesk.ai">info@picturesk.ai</a>
        </p>
      </Container>
    </footer>
  );
}
