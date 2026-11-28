import dt365 from './dt365.js';

const email = 'info@onwardticket365.com';

const onward365 = {
  key: 'onward365',
  name: 'OnwardTicket365',
  domain: 'onwardticket365.com',
  cloudinaryFolder: 'onward365',
  currency: 'USD',
  ticketPricing: {
    currency: 'USD',
    options: [
      { validity: '2 Days', price: 13, isActive: true, sortOrder: 0 },
      { validity: '7 Days', price: 19, isActive: true, sortOrder: 1 },
      { validity: '14 Days', price: 21, isActive: true, sortOrder: 2 },
    ],
  },
  timezone: 'Asia/Dubai',
  locale: 'en-US',
  emails: {
    from: email,
    support: email,
    noReply: email,
  },
  theme: {
    primaryColor: '#5b21b6',
    accentColor: '#ec4899',
  },
  seo: {
    titleTemplate: '%s | OnwardTicket365',
    defaultTitle: 'Onward Ticket for Proof of Onward Travel | OnwardTicket365',
    defaultDescription: 'Book a temporary flight reservation for proof of onward travel.',
    ogImage: '/og-image.png',
  },
  legal: dt365.legal,
};

export default onward365;
