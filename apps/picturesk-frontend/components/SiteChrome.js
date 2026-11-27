'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Footer from './Footer';
import Container from './Container';
import ProfileMenu from './ProfileMenu';
import Image from 'next/image';
import ServicesMenu from './ServicesMenu';
import { services, tools } from '../data/services';
import ServicePicker from './ServicePicker';
import { navCtaFor } from '../lib/products';

const FUNNEL_BASES = ['/ai-headshot-generator', '/ai-dating-photos'];
const V4_ROUTES = new Set(['/', '/ai-headshot-generator', '/ai-dating-photos', '/pricing']);

function Burger({ open, onClick, buttonRef }) {
  return (
    <button
      type="button"
      ref={buttonRef}
      className={`burger${open ? ' burger--open' : ''}`}
      aria-label={open ? 'Close menu' : 'Open menu'}
      aria-expanded={open}
      aria-controls="site-menu"
      onClick={onClick}
    >
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <span aria-hidden="true" />
    </button>
  );
}

export default function SiteChrome({ authed, email, children }) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const burgerRef = useRef(null);
  const pathname = usePathname();
  const inFunnel = FUNNEL_BASES.some((base) => pathname?.startsWith(`${base}/`));
  const cta = navCtaFor(pathname);
  const isHome = pathname === '/';
  const isV4 = V4_ROUTES.has(pathname);

  useEffect(() => {
    setOpen(false);
    setPicking(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        burgerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const links = (variant) => (
    <>
      {isHome ? (
        <>
          <ServicesMenu variant={variant} label="Headshots" groups={[services[0]]} />
          <ServicesMenu variant={variant} label="Dating Photos" groups={[services[1]]} />
        </>
      ) : <ServicesMenu variant={variant} />}
      {!isHome && <ServicesMenu variant={variant} label="Tools" groups={tools} />}
      <a className="navlink" href="/pricing">
        Pricing
      </a>
      <a className="navlink" href="/blog">
        Blog
      </a>
      {isHome && <ServicesMenu variant={variant} label="Tools" groups={tools} />}
      {authed ? (
        <ProfileMenu email={email} />
      ) : (
        <a className="navlink" href="/login">
          Log in
        </a>
      )}
      {cta.href ? (
        <a className="navcta" href={cta.href}>
          {cta.label}
        </a>
      ) : (
        <button
          type="button"
          className="navcta"
          onClick={() => {
            setOpen(false);
            setPicking(true);
          }}
        >
          {cta.label}
        </button>
      )}
    </>
  );

  if (inFunnel) {
    return (
      <>
        <header className="topbar topbar--funnel">
          <Container>
            <div className="topbar__inner">
              <a className="brand" href="/" aria-label="Picturesk.ai home">
                <Image className="brand__logo" src="/wordmark.png" alt="Picturesk" width={750} height={131} priority />
              </a>
              <a className="navlink" href="/contact" target="_blank" rel="noopener">
                Need help?
              </a>
            </div>
          </Container>
        </header>
        <div className="funnel-shell">
          {children}
          <Footer />
        </div>
      </>
    );
  }

  return (
    <>
      <header className={`topbar${isV4 ? ' topbar--v4' : ''}`}>
        <Container>
          <div className="topbar__inner">
            <a className="brand" href="/" aria-label="Picturesk.ai home">
              <Image className="brand__logo" src={isV4 ? '/wordmark-v4.png' : '/wordmark.png'} alt="Picturesk" width={750} height={131} priority />
            </a>
            <nav className="nav nav--desktop" aria-label="Main navigation">{links('dropdown')}</nav>
            <Burger buttonRef={burgerRef} open={open} onClick={() => setOpen((v) => !v)} />
          </div>
        </Container>

        <div id="site-menu" className={`drawer${open ? ' drawer--open' : ''}`} hidden={!open}>
          <Container>
            <nav className="drawer__nav" aria-label="Mobile navigation">{links('list')}</nav>
          </Container>
        </div>
      </header>
      {open && <div className="drawer__scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <ServicePicker open={picking} onClose={() => setPicking(false)} />
      {children}
      <Footer v4={isV4} />
    </>
  );
}
