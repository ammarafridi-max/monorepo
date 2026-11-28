'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useOutsideClick } from '../../../hooks/general/useOutsideClick';
import { defaultPages as travlDefaultPages } from './Navigation';
import { HiOutlineEnvelope, HiOutlineXMark } from 'react-icons/hi2';
import { CgMenuRightAlt } from 'react-icons/cg';
import { ChevronDown, ChevronRight } from 'lucide-react';
import Container from './Container';
import Currency from '../Currency';
import BrandMark from './BrandMark';

export default function MobileNavigation({ pages = travlDefaultPages, logoAlt = 'Logo', onDark = false, logoSrc, logoSrcOnDark, brandName, inFlow = false, menuDescription = "Find tickets, insurance, and support.", menuHeader = false }) {
  const pathname = usePathname();
  const wrapperRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openIndex, setOpenIndex] = useState(null);
  const [rendered, setRendered] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (menuOpen) {
      setRendered(true);
      return undefined;
    }
    setEntered(false);
    const timer = setTimeout(() => setRendered(false), 250);
    return () => clearTimeout(timer);
  }, [menuOpen]);

  useEffect(() => {
    if (!rendered || !menuOpen) return undefined;
    let inner;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
  }, [rendered, menuOpen]);

  useOutsideClick(wrapperRef, () => setMenuOpen(false));

  return (
    <nav className={`block lg:hidden z-9999 bg-transparent py-3 ${inFlow ? "relative" : "absolute top-0 left-0 right-0"}`}>
      <Container className="flex justify-between items-center">
        {brandName ? (
          <BrandMark
            logoSrc={logoSrc}
            logoSrcOnDark={logoSrcOnDark}
            brandName={brandName}
            logoAlt={logoAlt}
            onDark={onDark}
            size={32}
            priority
          />
        ) : (
          <Link href="/" className="w-40 h-auto flex items-center">
            <Image
              src="/logo.webp"
              alt={logoAlt}
              width={160}
              height={28}
              priority
              style={{ height: 'auto' }}
              className={`w-full h-auto object-contain ${onDark ? 'brightness-0 invert' : ''}`}
            />
          </Link>
        )}

        <button
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
          className={`-mr-2 flex h-11 w-11 items-center justify-center rounded-xl cursor-pointer transition-colors ${onDark ? 'text-white' : 'text-gray-900'}`}
        >
          {menuOpen ? (
            <HiOutlineXMark className="text-xl" />
          ) : (
            <CgMenuRightAlt className="text-xl" />
          )}
        </button>
      </Container>

      {rendered && (
        <>
          <div className={`fixed inset-0 bg-black/60 z-9998 transition-opacity duration-250 ease-out ${entered ? 'opacity-100' : 'opacity-0'}`} />
          <div className="fixed inset-0 z-9999 flex">
            <div
              ref={wrapperRef}
              className={`w-[88%] max-w-[400px] h-dvh overflow-y-auto overscroll-contain bg-white shadow-2xl border-r border-gray-200 px-5 pt-5 pb-8 transition-transform duration-250 ease-out ${entered ? 'translate-x-0' : '-translate-x-full'}`}
            >
              <div className="mb-5 pb-4 border-b border-gray-100">
                {menuHeader ? (
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.14em] text-primary-600 font-semibold">
                        Menu
                      </p>
                      {menuDescription && <p className="text-sm text-gray-500 mt-1">{menuDescription}</p>}
                    </div>
                    <Currency />
                  </div>
                ) : (
                  <Currency variant="full" className="w-full" />
                )}
              </div>

              {pages.map((page, i) => {
                if (page.subpages || page.columns) {
                  return (
                    <div key={i}>
                      <div
                        className="flex items-center justify-between px-3 py-2.5 text-[15px] font-medium text-gray-800 hover:bg-gray-100 rounded-xl"
                        onClick={() => setOpenIndex(openIndex === i ? null : i)}
                      >
                        <div className="flex items-center gap-3">
                          {page.icon}
                          <span>{page.name}</span>
                        </div>
                        {openIndex === i ? (
                          <ChevronDown size={20} />
                        ) : (
                          <ChevronRight size={20} />
                        )}
                      </div>

                      {openIndex === i && (
                        <div className="mt-1 mb-2 flex flex-col rounded-xl bg-gray-50 p-1.5">
                          {page.columns
                            ? page.columns.map((column, c) => (
                                <div key={c} className="mb-1 last:mb-0">
                                  <p className="px-6 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400">
                                    {column.title}
                                  </p>
                                  {column.links.map((item, k) => (
                                    <Link
                                      key={k}
                                      href={item.link}
                                      onClick={() => setMenuOpen(false)}
                                      className="block px-6 py-2.5 font-medium text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                                    >
                                      {item.name}
                                    </Link>
                                  ))}
                                </div>
                              ))
                            : page.subpages.map((sub, idx) => (
                                <Link
                                  key={idx}
                                  href={sub.link}
                                  onClick={() => setMenuOpen(false)}
                                  className="px-6 py-2.5 font-medium text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                  {sub.name}
                                </Link>
                              ))}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <Link
                    key={i}
                    href={page.links[0]}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 text-[15px] font-medium rounded-xl transition ${
                      page.links.includes(pathname)
                        ? 'bg-primary-100 text-primary-700'
                        : 'text-gray-800 hover:bg-gray-100'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {page.icon}
                      {page.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </>
      )}
    </nav>
  );
}
