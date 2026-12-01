import { Fragment } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import Button from '@/components/design-system/Button';
import PageHeader from '@/components/design-system/PageHeader';
import { PROSE_LINK } from '@/components/design-system/Prose';
import { HEADING, SUBHEADING } from '@/components/design-system/Shell';
import { getPublicVisaRuleApi } from '@travel-suite/frontend-shared/services/apiVisaRequirements';
import { nullOn404 } from '@travel-suite/frontend-shared/services/apiClient';
import { OUTCOME_UI } from '@travel-suite/frontend-shared/utils/visaOutcomes';
import {
  SITE_URL,
  buildBreadcrumbList,
  buildFAQPage,
  buildGraph,
  buildOrganization,
  buildWebPage,
  buildWebsite,
} from '@/lib/schema';
import { DEFAULT_COUNTRY } from '@/config/countries';
import {
  buildNationalityTable,
  isSchengenMember,
  isoParam,
  outcomeCounts,
  passportPhrase,
  resolveForNationality,
  withArticle,
} from '@/lib/visaCheck';

export const revalidate = 3600;

const slugFor = (code) => String(code).toLowerCase();

async function loadRule(destination) {
  const code = String(destination || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return null;
  const res = await getPublicVisaRuleApi(code).catch(nullOn404);
  return res?.data || res || null;
}

const TONE = {
  ok: 'border-green-200 bg-green-50 text-green-900',
  warn: 'border-amber-200 bg-amber-50 text-amber-900',
  alert: 'border-red-200 bg-red-50 text-red-900',
  muted: 'border-line bg-surface text-ink-soft',
};
const PILL = {
  ok: 'bg-green-100 text-green-800',
  warn: 'bg-amber-100 text-amber-800',
  alert: 'bg-red-100 text-red-800',
  muted: 'bg-brand-100 text-ink-soft',
};
const ui = (outcome) => OUTCOME_UI[outcome] ?? OUTCOME_UI.UNKNOWN;

export async function generateMetadata({ params }) {
  const { destination } = await params;
  const rule = await loadRule(destination);
  if (!rule) return { title: 'Not found', robots: { index: false, follow: false } };

  const name = withArticle(rule.destination);
  const rows = buildNationalityTable(rule);
  const counts = outcomeCounts(rows);
  const free = counts.VISA_FREE || 0;

  const title = `Do You Need a Visa for ${withArticle(rule.destination)}?`;
  const description = free
    ? `${free} nationalities enter ${name} without a visa. Check whether yours does, what the stay limit is, and where to apply from the UAE.`
    : `Check whether your passport needs a visa for ${name}, what the stay limit is, and where to apply from the UAE.`;

  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/visa-check/${slugFor(rule.destination)}` },
    robots: { index: !isSchengenMember(rule.destination), follow: true },
    openGraph: {
      url: `${SITE_URL}/visa-check/${slugFor(rule.destination)}`,
      title,
      description,
      images: [`${SITE_URL}/og-image.png`],
    },
    twitter: { card: 'summary_large_image', title, description, images: [`${SITE_URL}/og-image.png`] },
  };
}

export default async function VisaCheckDestinationPage({ params, searchParams }) {
  const { destination } = await params;
  const query = (await searchParams) || {};
  const rule = await loadRule(destination);
  if (!rule) notFound();

  const nationality = isoParam(query.nationality);
  const residence = isoParam(query.residence);
  const name = withArticle(rule.destination);
  const canonical = `${SITE_URL}/visa-check/${slugFor(rule.destination)}`;

  const rows = buildNationalityTable(rule, { residence });
  const counts = outcomeCounts(rows);
  const free = counts.VISA_FREE || 0;
  const answer = nationality ? resolveForNationality(rule, nationality, residence) : null;
  const answerUi = answer ? ui(answer.outcome) : null;

  const ordered = nationality
    ? [...rows].sort((a, b) => (a.code === nationality ? -1 : b.code === nationality ? 1 : 0))
    : rows;

  const pairs = [];
  for (let i = 0; i < ordered.length; i += 2) pairs.push([ordered[i], ordered[i + 1] ?? null]);

  const verified = rule.lastVerifiedAt
    ? new Date(rule.lastVerifiedAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const shortAnswer = answer
    ? `${answerUi.label} for ${passportPhrase(nationality)}${
        residence ? ` resident in ${withArticle(residence)}` : ''
      } travelling to ${name}. ${answer.note || answerUi.blurb}`
    : `${free} nationalities enter ${name} without a visa${
        rows.find((r) => r.outcome === 'VISA_FREE')?.maxStayDays
          ? ` for up to ${rows.find((r) => r.outcome === 'VISA_FREE').maxStayDays} days`
          : ''
      }. Every other passport needs one before travelling. Where you live changes where you apply, not whether you need it.`;

  const faqs = [
    {
      question: `Do you need a visa for ${name}?`,
      answer: shortAnswer,
    },
    ...(verified
      ? [
          {
            question: `When were the ${name} visa rules last checked?`,
            answer: `${verified}, against ${
              rule.officialSourceName || 'the official source'
            }. Requirements change without much notice, so confirm on the official page before you apply.`,
          },
        ]
      : []),
  ];

  const breadcrumbPaths = [
    { label: 'Home', path: '/' },
    { label: 'Visa check', path: '/visa-check' },
    { label: rule.destinationName, path: `/visa-check/${slugFor(rule.destination)}` },
  ];

  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage({ canonical, title: `Do You Need a Visa for ${name}?`, description: shortAnswer }),
    buildFAQPage({ canonical, title: `${rule.destinationName} visa requirements`, description: shortAnswer, faqs }),
    buildBreadcrumbList({ paths: breadcrumbPaths }),
  ]);

  const serviceCta = rule.isServiced && rule.visaSlug ? (
    <div className="mt-6 flex flex-col gap-4 rounded-card bg-navy px-5 py-5 text-white md:mt-8 md:flex-row md:items-center md:justify-between md:gap-8 md:px-8 md:py-7">
      <p className="max-w-[520px] text-[13.5px] leading-[1.6] text-on-navy-strong md:text-[15px] md:leading-[1.65]">
        Applying from the UAE? We prepare the file, check every document against current
        requirements and book the appointment.
      </p>
      <Button
        href={`/${DEFAULT_COUNTRY.slug}/visa/${rule.visaSlug}`}
        variant="light"
        className="md:shrink-0"
      >
        See what&apos;s included
      </Button>
    </div>
  ) : (
    <p className={`mt-6 md:mt-8 ${SUBHEADING}`}>
      We do not currently file {rule.destinationName} applications.{' '}
      <Link href={`/${DEFAULT_COUNTRY.slug}`} className={PROSE_LINK}>
        See the destinations we handle
      </Link>
      .
    </p>
  );

  const highlight = (code) => (code === nationality ? 'bg-brand-100' : '');

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }} />

      <PageHeader
        breadcrumbPaths={breadcrumbPaths}
        title={`Do you need a visa for ${name}?`}
        lede={shortAnswer}
      />

      <section className="pt-6 md:pt-10">
        <Container>
          {answer ? (
            <div className={`rounded-card border px-5 py-5 md:px-8 md:py-7 ${TONE[answerUi.tone]}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${PILL[answerUi.tone]}`}>
                  {answerUi.label}
                </span>
                {answer.basis === 'residence' ? (
                  <span className="rounded-full bg-white/70 px-2.5 py-1 text-xs font-medium text-ink-soft">
                    Based on your residence
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-[17px] font-semibold leading-snug md:text-xl">
                {answerUi.label} for {passportPhrase(nationality)}
                {residence ? ` resident in ${withArticle(residence)}` : ''}.
              </p>
              {answer.note ? <p className="mt-2 text-sm leading-relaxed">{answer.note}</p> : null}
              {answer.maxStayDays ? (
                <p className="mt-2 text-sm">Maximum stay: {answer.maxStayDays} days.</p>
              ) : null}
            </div>
          ) : null}

          {answer && answer.outcome !== 'VISA_FREE' ? serviceCta : null}

          <h2 className={`${answer ? 'mt-10 md:mt-[72px]' : ''} ${HEADING}`}>
            Who needs a visa for {name}?
          </h2>
          <p className={`mt-2 md:mt-4 ${SUBHEADING}`}>
            Every nationality, resolved against the current rule. {rows.length} passports listed
            {residence ? `, with your ${withArticle(residence)} residence applied` : ''}.
          </p>

          <div className="mt-4 overflow-x-auto rounded-card border border-line bg-surface px-5 py-2 md:mt-8 md:px-7 md:py-3">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-body">
                  <th className="py-3 pr-3 font-semibold">Nationality</th>
                  <th className="py-3 pr-3 font-semibold">Requirement</th>
                  <th className="py-3 pr-8 font-semibold">Max stay</th>
                  <th className="py-3 pr-3 font-semibold sm:border-l sm:border-line sm:pl-6">
                    Nationality
                  </th>
                  <th className="py-3 pr-3 font-semibold">Requirement</th>
                  <th className="py-3 font-semibold">Max stay</th>
                </tr>
              </thead>
              <tbody>
                {pairs.map(([left, right], i) => (
                  <tr key={left.code} className="border-b border-line-soft last:border-0">
                    {[left, right].map((row, side) =>
                      row ? (
                        <Fragment key={row.code}>
                          <td
                            className={`whitespace-nowrap py-2.5 pr-3 ${side === 1 ? 'sm:border-l sm:border-line-soft sm:pl-6' : ''} ${highlight(row.code)} ${
                              row.code === nationality ? 'font-semibold text-ink' : 'text-ink-soft'
                            }`}
                          >
                            {row.name}
                          </td>
                          <td className={`py-2.5 pr-3 ${highlight(row.code)}`}>
                            <span
                              className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${PILL[ui(row.outcome).tone]}`}
                            >
                              {ui(row.outcome).label}
                            </span>
                          </td>
                          <td
                            className={`whitespace-nowrap py-2.5 ${side === 0 ? 'pr-8' : ''} tabular-nums text-ink-body ${highlight(row.code)}`}
                          >
                            {row.maxStayDays ? `${row.maxStayDays} days` : '\u2014'}
                          </td>
                        </Fragment>
                      ) : (
                        <Fragment key={`pad-${i}`}>
                          <td /><td /><td />
                        </Fragment>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rule.residenceOverrides?.length ? (
            <div className="mt-3 rounded-card bg-brand-100 px-5 py-5 md:mt-4 md:px-8 md:py-7">
              <p className="text-[15px] font-semibold text-ink md:text-base">
                If you live in {withArticle(DEFAULT_COUNTRY.code)}
              </p>
              <p className={`mt-1.5 max-w-[760px] ${SUBHEADING} text-ink-soft`}>
                {rule.residenceOverrides.find((o) => o.residence === DEFAULT_COUNTRY.code)?.note ||
                  `Residence does not change whether you need a visa for ${name}, but it decides where you apply. Applications are filed from ${DEFAULT_COUNTRY.hub} rather than your country of nationality.`}
              </p>
            </div>
          ) : null}

          {rule.generalNotes ? (
            <p className={`mt-5 max-w-[760px] md:mt-6 ${SUBHEADING}`}>{rule.generalNotes}</p>
          ) : null}

          <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-4 text-[12.5px] text-ink-body md:mt-6">
            {rule.officialSourceUrl ? (
              <span>
                Source{' '}
                <a
                  href={rule.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={PROSE_LINK}
                >
                  {rule.officialSourceName || 'official government site'}
                </a>
              </span>
            ) : null}
            {verified ? <span>Last checked {verified}</span> : null}
          </p>

          {serviceCta}
        </Container>
      </section>
    </>
  );
}
