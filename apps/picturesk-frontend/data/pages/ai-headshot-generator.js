import { samples, heroShots } from '../samples';

const sample = samples[0];

export const aiHeadshotGenerator = {
  hero: {
    eyebrow: 'AI Headshot Generator',
    title: "Headshots that don't look AI.",
    lede: 'Picturesk is an AI headshot generator. Upload five to fifteen selfies, choose the backgrounds and outfits you want, and pay once. We train a model on your own face, generate a set of professional headshots across those looks, and email them to you in about an hour. No studio, no photographer, no subscription.',
    cta: 'Get my headshots',
    promises: [
      'Look-like-you guarantee, or your money back',
      'Three one-time plans, from nine dollars',
      'Delivered by email in about an hour',
    ],
    shots: [
      { src: heroShots[0], alt: 'AI headshot of a man in a black turtleneck against greenery', position: '50% 28%' },
      { src: heroShots[1], alt: 'AI headshot of a man in a navy polo in front of a bookshelf', position: '50% 34%' },
      { src: heroShots[2], alt: 'AI headshot of a man in a light polo in an office', position: '50% 34%' },
    ],
  },

  showcase: {
    eyebrow: 'The work',
    title: 'Real people, real selfies, real sets.',
    lede: 'Every set below started as ordinary phone selfies that were never meant to be headshots. Same person, same face, photographed properly.',
    sample: {
      name: sample.name,
      role: sample.role,
      story: sample.story,
      used: sample.used,
      before: sample.before.map((src, i) => ({ src, alt: `${sample.name} selfie ${i + 1}`, position: ['50% 38%', '50% 37%', '50% 40%'][i] })),
      after: sample.after.map((src, i) => ({ src, alt: `${sample.name} headshot ${i + 1}`, position: '50% 32%' })),
    },
  },

  process: {
    title: 'Three steps, about an hour.',
    lede: "No studio, no shoot, no waiting on a photographer's calendar.",
  },

  looks: {
    eyebrow: 'The catalogue',
    title: 'Pick the backdrops you actually need.',
    lede: 'Your plan decides how many you can choose. Every one of them is a backdrop in the generator, not a mood board.',
    note: 'Outfits are chosen the same way: suits, shirts, knits, polos and black tie. Your set is spread across whatever you pick.',
  },

  benefits: {
    eyebrow: 'Why Picturesk',
    title: 'Built so you never pay for a bad set.',
    lede: 'Every AI headshot tool promises studio photos. The difference is what happens when your input is not perfect, when a run fails, and when the results land in your inbox.',
  },

  useCases: {
    eyebrow: "Who it's for",
    title: 'Headshots for LinkedIn, resumes, and your team.',
    lede: 'One set of professional headshots you control, ready for wherever you show up online.',
  },

  pricing: {
    eyebrow: 'Pricing',
    title: 'Three plans. One time.',
    lede: 'Every plan trains a model on your own face and delivers at full resolution. What changes is how many headshots you get and how much of the catalogue you can pick from.',
    cta: 'Get my headshots',
  },

  testimonials: {
    eyebrow: 'Testimonials',
    title: 'What people say about their set.',
    lede: 'The test is not whether the photos look good. It is whether the people who know you think they look like you.',
  },

  faq: {
    title: 'Questions, answered.',
  },

  cta: {
    title: 'Your headshots, in about an hour.',
    lede: 'Pick your looks, upload your photos, pay once. We handle the rest.',
    button: 'Get my headshots',
  },
};
