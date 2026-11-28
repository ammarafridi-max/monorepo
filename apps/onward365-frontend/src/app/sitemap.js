import { policies, siteUrl } from '@/config';

export default function sitemap() {
  return ['/', ...policies.map(([, href]) => href)].map(href => ({ url: `${siteUrl}${href}` }));
}
