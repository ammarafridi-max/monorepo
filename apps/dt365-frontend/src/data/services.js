import { MdOutlineHotel } from 'react-icons/md';

export const hotelService = {
  icon: <MdOutlineHotel />,
  title: 'Hotel Reservations',
  description:
    'A confirmed hotel reservation in your name for your visa file, booked by our team to match your flight dates and emailed to you, usually within a few hours. Start from the Hotel tab in the form above.',
};

export const processSteps = [
  {
    title: 'Tell us what you need',
    text: 'Enter your route, travel dates and passenger details for a dummy ticket, or your city and dates for a hotel reservation. It takes less than two minutes.',
  },
  {
    title: 'Choose your service',
    text: 'Pick a dummy ticket, a hotel reservation or both, then choose how long the flight reservation needs to stay live. Need travel insurance as well? Email us your trip details and we will arrange it.',
  },
  {
    title: 'Pay and get it by email',
    text: 'Pay securely online. Your dummy ticket arrives by email within minutes, and your hotel reservation follows by email once our team has booked it, usually within a few hours.',
  },
];
