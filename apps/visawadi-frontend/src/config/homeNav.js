import { DEFAULT_COUNTRY } from "@/config/countries";

const DIRECTORY = `/${DEFAULT_COUNTRY.slug}`;

export const NAV_LINKS = [
  { label: "Destinations", href: DIRECTORY, menu: true },
  { label: "Visa check", href: "/visa-check" },
  { label: "Contact us", href: "/contact" },
];

export const DESTINATIONS_MENU = {
  allHref: DIRECTORY,
  primary: [
    { slug: "schengen", label: "Schengen", code: "EU", desc: "29 countries, one visa" },
    { slug: "united-kingdom", label: "United Kingdom", code: "GB", desc: "Tourism, business and family visits" },
    { slug: "usa", label: "United States", code: "US", desc: "B1/B2 visitor visa" },
    { slug: "canada", label: "Canada", code: "CA", desc: "Temporary resident visa" },
    { slug: "saudi-arabia", label: "Saudi Arabia", code: "SA", desc: "Tourist and visit visas" },
  ],
  schengen: [
    { slug: "austria-visa", label: "Austria" },
    { slug: "czech-republic-visa", label: "Czech Republic" },
    { slug: "france-visa", label: "France" },
    { slug: "germany-visa", label: "Germany" },
    { slug: "greece-visa", label: "Greece" },
    { slug: "italy-visa", label: "Italy" },
    { slug: "netherlands-visa", label: "Netherlands" },
    { slug: "portugal-visa", label: "Portugal" },
    { slug: "spain-visa", label: "Spain" },
    { slug: "switzerland-visa", label: "Switzerland" },
  ],
};

export const PRIMARY_ACTION = { label: "Apply for a visa", href: DIRECTORY };

export const FOOTER_COLUMNS = [
  {
    heading: "Visa assistance",
    links: [
      { label: "All destinations", href: DIRECTORY },
      { label: "Schengen visa", href: `${DIRECTORY}/visa/schengen` },
      { label: "United Kingdom", href: `${DIRECTORY}/visa/united-kingdom` },
      { label: "United States", href: `${DIRECTORY}/visa/usa` },
      { label: "Canada", href: `${DIRECTORY}/visa/canada` },
      { label: "Saudi Arabia", href: `${DIRECTORY}/visa/saudi-arabia` },
    ],
  },
  {
    heading: "Schengen countries",
    links: [
      { label: "Austria", href: `${DIRECTORY}/visa/austria-visa` },
      { label: "Czech Republic", href: `${DIRECTORY}/visa/czech-republic-visa` },
      { label: "France", href: `${DIRECTORY}/visa/france-visa` },
      { label: "Germany", href: `${DIRECTORY}/visa/germany-visa` },
      { label: "Greece", href: `${DIRECTORY}/visa/greece-visa` },
      { label: "Italy", href: `${DIRECTORY}/visa/italy-visa` },
      { label: "Netherlands", href: `${DIRECTORY}/visa/netherlands-visa` },
      { label: "Portugal", href: `${DIRECTORY}/visa/portugal-visa` },
      { label: "Spain", href: `${DIRECTORY}/visa/spain-visa` },
      { label: "Switzerland", href: `${DIRECTORY}/visa/switzerland-visa` },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About us", href: "/about" },
      { label: "Visa check", href: "/visa-check" },
      { label: "Blog", href: "/blog" },
      { label: "FAQs", href: "/faq" },
      { label: "Contact us", href: "/contact" },
    ],
  },
];

export const FOOTER_LEGAL = [
  { label: "Privacy policy", href: "/privacy-policy" },
  { label: "Terms and conditions", href: "/terms-and-conditions" },
];
