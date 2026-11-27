'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { sendReservationApi } from '../../services/apiDummyTickets.js';

export function useSendReservation({ send = sendReservationApi, onSettled } = {}) {
  const queryClient = useQueryClient();
  const { mutate: sendReservation, mutateAsync: sendReservationAsync, isPending: isSending } = useMutation({
    mutationFn: send,
    onSettled,
    onSuccess: () => {
      toast.success('Reservation sent to the customer.');
      if (send !== sendReservationApi) return;
      queryClient.invalidateQueries({ queryKey: ['dummytickets'] });
      queryClient.invalidateQueries({ queryKey: ['dummyticket'] });
      queryClient.invalidateQueries({ queryKey: ['nav-badges'] });
    },
    onError: (err) => {
      toast.error(err?.message || 'Could not send reservation.');
    },
  });

  return { sendReservation, sendReservationAsync, isSending };
}
