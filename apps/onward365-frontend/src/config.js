import { getBrand } from '@travel-suite/config';

export const brand = getBrand('onward365');
export const siteUrl = `https://${brand.domain}`;
export const supportEmail = brand.emails.support;

export const policies = [
  ['Terms & Conditions', '/terms-and-conditions'],
  ['Privacy Policy', '/privacy-policy'],
  ['Cancellation & Refunds', '/cancellation-and-refunds'],
];
