import { Router } from 'express';
import { uploadReservationPdf } from './reservation-upload.js';
import { createFixedWindowLimiter } from '@travel-suite/utils/fixed-window-limiter';


const createRequestLimiter = createFixedWindowLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  onLimit: (_req, res) =>
    res.status(429).json({
      status: 'fail',
      message: 'Too many booking attempts from this network. Please try again later or email us.',
    }),
});

export function createTicketRouter({ controller, auth, allowPortalSend = true }) {
  const router = Router();
  const { protect, identify, restrictTo } = auth;

  router.post('/', createRequestLimiter, controller.createTicketRequest);
  router.post('/checkout', controller.createStripePaymentUrl);
  router.post('/paypal/checkout', controller.createPayPalOrder);
  router.post('/paypal/capture', controller.capturePayPalOrder);

  // Must stay above the public /:sessionId route or Express matches these literal paths as a sessionId.
  router.post('/audience-export', protect, restrictTo('admin'), controller.exportAudiences);
  router.get('/latest-paid', protect, restrictTo('admin', 'agent'), controller.getLatestPaidTicket);
  router.get('/stats', protect, restrictTo('admin', 'agent'), controller.getTicketStats);
  router.get('/events', protect, restrictTo('admin', 'agent'), controller.streamEvents);

  router.patch('/:sessionId', createRequestLimiter, controller.updateTicketRequest);

  router.get('/:sessionId/quote', controller.getTicketQuote);
  router.get('/:sessionId/reservation', protect, restrictTo('admin', 'agent'), controller.getReservationFile);
  router.get('/:sessionId', identify, controller.getTicketBySessionId);

  router.get('/', protect, restrictTo('admin', 'agent'), controller.getAllTickets);
  router.patch('/:sessionId/order-status', protect, restrictTo('admin', 'agent'), controller.updateOrderStatus);
  router.patch('/:sessionId/delivery', protect, restrictTo('admin', 'agent'), controller.updateDelivery);
  if (allowPortalSend) {
    router.post('/:sessionId/send-reservation', protect, restrictTo('admin', 'agent'), uploadReservationPdf, controller.sendReservation);
  }

  router.delete('/:sessionId', protect, restrictTo('admin'), controller.deleteTicket);
  router.post('/refund/:transactionId', protect, restrictTo('admin'), controller.refundByTransactionId);

  return router;
}
