export const home = {
  hero: {
    eyebrow: 'Your AI photo studio',
    titleLead: 'Every version of you,',
    titleAccent: 'beautifully captured.',
    lede: 'Upload a handful of selfies once. We train a model on your own face and make the photos you actually need: professional headshots for work, or candid photos for the dating apps.',
    primary: 'Create your photos',
    secondary: 'See how it works',
    marks: [
      { label: 'From your own selfies', detail: 'Five to fifteen is enough' },
      { label: 'Full resolution, no watermark', detail: 'On every plan' },
      { label: 'One payment', detail: 'No subscription, no credits' },
    ],
  },

  studios: {
    title: 'Choose your studio.',
    lede: 'Two shoots, one face. Each has its own catalogue, its own prices and its own flow, and both are built from the same selfies.',
    items: [
      {
        id: 'headshots',
        name: 'Professional Headshots',
        who: 'For LinkedIn, CVs, company pages and speaker bios.',
        body: 'Studio backdrops, offices and outdoor looks, in suits, shirts and knits. Head and shoulders, framed for a profile crop.',
        cta: 'Get headshots',
        href: '/ai-headshot-generator/about',
        learn: '/ai-headshot-generator',
        image: '/work/hero-2.jpg',
        links: [
          { label: 'LinkedIn headshots', href: '/linkedin-headshots' },
          { label: 'Real estate agents', href: '/real-estate-agent-headshots' },
          { label: 'AI vs photographer', href: '/ai-headshots-vs-photographer' },
        ],
      },
      {
        id: 'dating',
        name: 'Dating Photos',
        who: 'For Hinge, Tinder and Bumble.',
        body: 'Coffee shops, rooftops, trails and dinner tables, in clothes you would actually wear. Candid framing, natural light, real skin.',
        cta: 'Get dating photos',
        href: '/ai-dating-photos/about',
        learn: '/ai-dating-photos',
        image: null,
        scenes: ['Coffee shop', 'Rooftop at golden hour', 'City street, evening', 'Hiking trail', 'Beach at sunset', 'Park picnic'],
        links: [
          { label: 'Hinge photos', href: '/hinge-photos' },
          { label: 'Tinder photos', href: '/tinder-photos' },
          { label: 'Bumble pictures', href: '/bumble-photos' },
          { label: 'Dating photos for men', href: '/dating-profile-photos-for-men' },
        ],
      },
    ],
  },

  process: {
    title: 'How it works.',
    lede: 'Four steps. The only part that takes any of your time is the upload.',
    steps: [
      {
        title: 'Create your account',
        body: 'Sign up with an email address or with Google. Your account is what holds the model we train, so a second set later needs no new upload.',
      },
      {
        title: 'Pick your plan and your look',
        body: 'Choose how many photos you want, then the backgrounds and outfits the set gets built around. Tell us a little about you so the results match.',
      },
      {
        title: 'Upload five to fifteen selfies',
        body: 'We check each photo as you add it and say which ones will not work, with the reason. You find that out before you pay, not after.',
      },
      {
        title: 'Your set arrives by email',
        body: 'We train a model on your face, generate the set, then email you a link. Nothing to keep open and nothing to watch.',
      },
    ],
  },

  gallery: {
    title: 'Ordinary selfies in. A set you would actually use out.',
    lede: 'The photos on the left are the entire input. No studio, no photographer, no retouching by hand.',
    sourceLabel: 'What went in',
    resultLabel: 'What came back',
    before: ['/work/before-1.jpg', '/work/before-2.jpg', '/work/before-3.jpg'],
    after: ['/work/hero-2.jpg', '/work/after-2.jpg', '/work/hero-3.jpg', '/work/after-1.jpg'],
    credit: 'Our founder’s own set, made with Picturesk and shared with his permission.',
  },

  pricing: {
    title: 'What it costs.',
    lede: 'You pay once per set. There is no subscription, no credit balance and nothing held back behind a higher tier: every plan trains a model on your own face and delivers at full resolution.',
    note: 'A small starter set is free once per account, so you can see how it looks before you spend anything.',
    cta: 'See all plans',
  },

  close: {
    title: 'Pick a shoot. Upload once.',
    lede: 'Headshots for work, dating photos for the apps, or both from the same selfies.',
    cta: 'Create your photos',
  },
};
