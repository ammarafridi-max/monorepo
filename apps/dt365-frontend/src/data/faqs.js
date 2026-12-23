import { EMAIL } from '@/config/contact';

export const refundFaq = {
  question: 'Can I get a refund if my visa is refused?',
  answer: `Yes, in one case. If your visa is refused because the embassy could not verify our flight reservation, we refund your order. Email the refusal letter to ${EMAIL} as proof, showing the reservation as the reason, and we refund you once we have checked it. We cannot refund a refusal for any other reason, because no flight reservation can guarantee a visa decision.`,
};

export const faqGroups = [
  {
    title: 'What a dummy ticket is',
    faqs: [
      {
        question: 'Is a dummy flight ticket the same as a dummy air ticket?',
        answer:
          'Yes. Dummy ticket, dummy flight ticket and dummy air ticket all describe an unticketed flight reservation held on a global distribution system with a verifiable PNR. Consulates and airlines sometimes call it a flight itinerary or a temporary reservation instead. The name changes, the document does not.',
      },
      {
        question: 'What is a {keyword}?',
        answer:
          'A {keyword} is a temporary and verifiable flight reservation that shows your planned onward or return travel. It is commonly used when airlines or immigration authorities ask for proof that you intend to leave the destination country within the allowed period.',
      },
      {
        question: 'What is a {keyword} used for?',
        answer:
          'A {keyword} is typically used as proof of onward or return travel during airline check-in or immigration screening. Travelers often use it when they are required to show travel plans without committing to a full-priced airline ticket.',
      },
      {
        question: 'Do I need to buy an actual flight ticket?',
        answer:
          'No, a {keyword} allows you to demonstrate onward travel plans without purchasing an actual airline ticket, helping you avoid unnecessary costs.',
      },
      {
        question: 'Can I book a one-way or return {keyword}?',
        answer:
          'Yes, you can choose between one-way or return {keyword} options based on your travel route and the requirements of the airline or immigration authority.',
      },
    ],
  },
  {
    title: 'Verification and validity',
    faqs: [
      {
        question: 'Does a {keyword} include a verifiable PNR?',
        answer:
          'Yes, every {keyword} comes with a valid PNR (Passenger Name Record) on global GDS platforms (Amadeus, Sabre, Travelport), the same systems travel agents and visa officers use to confirm flight reservations.',
      },
      {
        question: 'How can I verify my {keyword}?',
        answer:
          'Your {keyword} carries a six-character PNR on global GDS platforms (Amadeus, Sabre, Travelport). Any IATA-accredited travel agent can look it up there, and visa officers routinely use the same systems to confirm reservations during the validity period.',
      },
      {
        question: 'How long is a {keyword} valid for?',
        answer:
          'You can choose a {keyword} validity of 48 hours, 7 days, or 14 days. The validity period should match the timeframe in which you need to present proof of onward travel.',
      },
      {
        question: 'Can I use a {keyword} for airline check-in?',
        answer:
          'Yes, many travelers use a {keyword} during airline check-in when asked to show proof of onward or return travel. Acceptance ultimately depends on the airline’s policies.',
      },
      {
        question: 'Is a {keyword} suitable for immigration checks?',
        answer:
          'A {keyword} is commonly used when immigration officers request proof of onward travel. However, final acceptance is always at the discretion of immigration authorities.',
      },
    ],
  },
  {
    title: 'Price, delivery and refunds',
    faqs: [
      {
        question: 'How much does a {keyword} cost?',
        answer:
          'A {keyword} costs USD 13 for 2 days validity, USD 19 for 7 days, or USD 21 for 14 days. All three tiers include the same verifiable PNR and the same accepted format, so pick the validity that matches your appointment or travel window.',
      },
      {
        question: 'How long does it take to receive my {keyword}?',
        answer:
          'Most {keyword}s are generated automatically and delivered by email within 10 to 15 minutes after successful payment, making it suitable for urgent travel needs.',
      },
      {
        question: 'What payment methods do you accept?',
        answer:
          'We accept secure online payments through Stripe, allowing you to pay using major credit and debit cards in a safe and encrypted checkout environment.',
      },
      refundFaq,
    ],
  },
  {
    title: 'Hotel reservations and travel insurance',
    faqs: [
      {
        question: 'Do you sell hotel reservations for visa applications?',
        answer:
          'Yes. We issue confirmed hotel reservations for visa files, booked by our team to match the dates on your flight reservation and emailed to you, usually within a few hours. Start from the Hotel tab in the booking form.',
      },
      {
        question: 'Do you sell travel insurance?',
        answer: `Not on the site, but we arrange it on request by email. Send your trip details to ${EMAIL} and we will prepare your cover.`,
      },
    ],
  },
];

export const faqArray = faqGroups.flatMap((group) => group.faqs);

export function formatFaqArray(arr, keyword) {
  const newFaqs = arr.map(arr => {
    const question = arr.question.replaceAll('{keyword}', keyword);
    const answer = arr.answer.replaceAll('{keyword}', keyword);
    return { question, answer };
  });

  return newFaqs;
}


export const homepageFaqs = [
  {
    question: 'What is a dummy ticket and do I need one for my visa?',
    answer:
      'A dummy ticket is a genuine flight reservation with a verifiable PNR, used to show proof of travel intent for a visa application. Most embassies and visa centres accept them in place of a fully paid ticket.',
  },
  {
    question: 'Do your dummy tickets work for Schengen visa applications?',
    answer:
      'Yes. Our dummy tickets meet the documentation requirements for Schengen applications and are accepted by VFS, BLS, and embassies. They include a verifiable PNR and are formatted to match what visa officers expect.',
  },
  {
    question: 'Does your travel insurance meet Schengen requirements?',
    answer:
      'Yes. Our travel insurance plans include the mandatory minimum medical coverage and are valid across all 26 Schengen member states.',
  },
  {
    question: 'How quickly will I receive my documents?',
    answer:
      'Dummy tickets are delivered to your inbox within minutes of payment. Travel insurance is arranged on request and typically issued the same working day.',
  },
  {
    question: 'What visa types do your services support?',
    answer:
      'Our services are suitable for a wide range of visa applications, including Schengen, UK, Canada, Australia, Turkey, Thailand, and more.',
  },
  {
    question: 'What payment methods do you accept?',
    answer:
      "We accept card payments through Stripe's secure checkout. Payment links are also available on request.",
  },
  {
    question: 'Is visa assistance available?',
    answer:
      'We are launching a full visa assistance service soon. In the meantime, we can help with all the supporting documents your application needs.',
  },
];

export const insuranceFaqs = [
  {
    question: 'Is travel insurance mandatory for UAE residents?',
    answer:
      'Yes, many countries require valid travel insurance, especially Schengen states and other visa-based international destinations.',
  },
  {
    question: 'Does this travel insurance meet Schengen visa requirements?',
    answer:
      'Yes, our plans include minimum €30,000 medical coverage required for Schengen visa applications and embassy approval.',
  },
  {
    question: 'How quickly will I receive my insurance policy?',
    answer:
      'Your travel insurance policy is issued instantly and delivered to your email within minutes after successful payment.',
  },
  {
    question: 'Can UAE residents purchase travel insurance online?',
    answer:
      'Yes, UAE residents can purchase and receive fully valid travel insurance online without visiting any office.',
  },
  {
    question: 'What does the travel insurance cover?',
    answer:
      'Coverage includes emergency medical expenses, hospitalization, trip cancellation, baggage loss, and other unexpected travel incidents.',
  },
  {
    question: 'Is COVID-19 covered under the travel insurance?',
    answer:
      'Yes, most plans include COVID-19 medical coverage during your international trip, subject to policy terms.',
  },
  {
    question: 'Can I buy travel insurance after booking my flight?',
    answer:
      'Yes, you can purchase travel insurance anytime before your departure date, even after flight confirmation.',
  },
  {
    question: 'How do I buy travel insurance online in the UAE?',
    answer:
      'Select your trip dates and destination, add traveler details, and complete secure payment online to receive your travel insurance policy instantly by email.',
  },
  {
    question: 'Do you offer instant travel insurance for visa applications?',
    answer:
      'Yes, we provide travel insurance with instant policy delivery that is suitable for embassy and visa applications, including Schengen requirements.',
  },
  {
    question: 'Is this travel insurance valid worldwide?',
    answer:
      'Yes, coverage is available for most international destinations depending on your selected region and policy type.',
  },
  {
    question: 'Can I get travel insurance for family or group travel?',
    answer:
      'Yes, you can insure multiple travelers in one booking by selecting the number of adults, children, and seniors during checkout.',
  },
  {
    question: 'Can I extend my travel insurance policy?',
    answer:
      'Yes, policy extensions are possible before expiry, subject to insurer approval and eligibility conditions.',
  },
  {
    question: 'What documents are required to purchase travel insurance?',
    answer:
      'You only need basic travel details, passport information, destination country, and confirmed travel dates.',
  },
  {
    question: 'Is travel insurance refundable if my visa is rejected?',
    answer:
      'Some plans offer refunds after visa rejection, depending on policy terms and supporting documentation.',
  },
];
