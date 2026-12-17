import { createContext, useContext } from 'react';

export const BottomInset = createContext(0);

export function useBottomInset() {
  return useContext(BottomInset);
}
