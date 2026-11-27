import { samples } from './samples';

// Genuine founder sample set. Replace images here when more photography is available.
const sample = samples[0];
export const homePhotos = {
  library: { src: sample.after[1], alt: 'Ammar in a dark knit with a library backdrop', position: '50% 34%' },
  greenery: { src: sample.after[2], alt: 'Ammar in a navy polo against green foliage', position: '50% 36%' },
  office: { src: sample.after[3], alt: 'Ammar in a dark knit in an office', position: '50% 36%' },
};

export const home = {
  hero: {
    eyebrow: 'Your AI photo studio',
    titleLead: 'Every version of you,',
    titleAccent: 'beautifully captured.',
    lede: 'Professional headshots and dating photos, created from your selfies with AI.',
    primary: 'Create Your Photos',
    secondary: 'See How It Works',
    portraits: [homePhotos.library, homePhotos.greenery, homePhotos.office],
    marks: [
      { id: 'selfies', label: 'From your selfies' },
      { id: 'quality', label: 'Full-resolution photos' },
      { id: 'payment', label: 'One-time payment' },
    ],
  },
  studios: {
    items: [
      {
        id: 'headshots', name: 'Professional Headshots',
        body: 'Polished photos for LinkedIn, your CV, and your personal brand.',
        cta: 'Get Headshots', href: '/ai-headshot-generator/about', learn: '/ai-headshot-generator',
        image: { ...homePhotos.library, position: '50% 16%' },
      },
      {
        id: 'dating', name: 'Dating Photos',
        body: 'Natural, authentic photos that help you stand out on dating apps.',
        cta: 'Get Dating Photos', href: '/ai-dating-photos/about', learn: '/ai-dating-photos',
        image: { ...homePhotos.greenery, position: '50% 16%' },
      },
    ],
  },
  gallery: {
    title: "From selfies to photos you’ll love.",
    before: sample.before.map((src, i) => ({ src, alt: `Original phone selfie ${i + 1} of Ammar`, position: ['50% 38%', '50% 37%', '50% 40%'][i] })),
    after: [homePhotos.library, homePhotos.greenery, homePhotos.office],
    credit: 'One person, one Picturesk sample set. Original selfies and AI-generated results.',
  },
  process: {
    title: 'How it works.',
    lede: 'Your photos, in three simple steps.',
    steps: [
      { title: 'Upload your selfies', body: 'Add 5–15 clear photos of yourself.' },
      { title: 'Personalize your look', body: 'Choose your looks, outfits, and backgrounds.' },
      { title: 'Receive your photos', body: 'We’ll email you when your photos are ready.' },
    ],
  },
  close: {
    title: 'Ready to create your best photos?',
    lede: 'Professional or dating photos, made from your selfies.',
    cta: 'Create Your Photos',
    image: homePhotos.office,
  },
};
