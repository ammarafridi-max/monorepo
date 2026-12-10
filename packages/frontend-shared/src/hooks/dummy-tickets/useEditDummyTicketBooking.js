'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { saveDummyTicketApi } from '../../services/apiDummyTickets.js';

export function useEditDummyTicketBooking(sessionId) {
  const queryClient = useQueryClient();

  const { mutateAsync: editDummyTicketBooking, isPending: isEditingDummyTicketBooking } = useMutation({
    mutationFn: (payload) => saveDummyTicketApi(sessionId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dummyticket', sessionId] }),
        queryClient.invalidateQueries({ queryKey: ['dummy-ticket-quote', sessionId] }),
      ]);
      toast.success('Booking updated');
    },
    onError: (err) => {
      toast.error(err?.message || 'Could not update the booking');
    },
  });

  return { editDummyTicketBooking, isEditingDummyTicketBooking };
}
