'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { services } from '../data/services';

function ChevronDown({ open }) {
  return (
    <svg
      className={`services__chev${open ? ' services__chev--open' : ''}`}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M4 6l4 4 4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ServicesMenu({ variant = 'dropdown', label = 'Services', groups = services }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const focusPending = useRef(null);
  const panelId = useId();

  function focusPanelLink(edge) {
    const links = panelRef.current?.querySelectorAll('a[href]');
    const link = edge === 'last' ? links?.[links.length - 1] : links?.[0];
    link?.focus();
  }

  function onTriggerKeyDown(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const edge = event.key === 'ArrowUp' ? 'last' : 'first';
    if (open) focusPanelLink(edge);
    else {
      focusPending.current = edge;
      setOpen(true);
    }
  }

  useEffect(() => {
    if (!open) return undefined;
    if (focusPending.current) {
      focusPanelLink(focusPending.current);
      focusPending.current = null;
    }
    function onDocClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        setOpen(false);
        if (ref.current?.contains(document.activeElement)) triggerRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (variant === 'list') {
    return (
      <div className="services-list">
        {groups.map((group) => (
          <div className="services-list__group" key={group.id}>
            <p className="services-list__title">{group.label}</p>
            {group.pages.map((p) => (
              <a className="services-list__link" href={p.href} key={p.href}>
                {p.label}
              </a>
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="services"
      ref={ref}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && !ref.current?.contains(document.activeElement)) setOpen(false);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        className="navlink navlink--button services__trigger"
        ref={triggerRef}
        aria-controls={panelId}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onTriggerKeyDown}
      >
        {label}
        <ChevronDown open={open} />
      </button>

      <div id={panelId} ref={panelRef} className={`services__panel${groups.length === 1 ? ' services__panel--single' : ''}`} hidden={!open}>
        {groups.map((group) => (
          <div className="services__group" key={group.id}>
            <a className="services__head" href={group.href}>
              <span className="services__label">{group.label}</span>
              <span className="services__tagline">{group.tagline}</span>
            </a>
            <ul className="services__pages">
              {group.pages.map((p) => (
                <li key={p.href}>
                  <a className="services__page" href={p.href}>
                    {p.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
