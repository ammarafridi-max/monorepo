import { Instrument_Serif } from 'next/font/google';

export const display = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--pk-display',
  display: 'swap',
});
