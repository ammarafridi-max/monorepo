import mongoose from 'mongoose';
import { attributionSchemaField } from '@travel-suite/utils';
import { v4 as uuidv4 } from 'uuid';
import { TICKET_VALIDITIES, SHORTEST_VALIDITY } from '../validity.js';

const PassengerSchema = new mongoose.Schema({
  type: String,
  title: String,
  firstName: { type: String, trim: true },
  lastName: { type: String, trim: true },
});

const SegmentSchema = new mongoose.Schema({
  departure: { iataCode: String, date: String, time: String },
  arrival: { iataCode: String, date: String, time: String },
  duration: String,
  carrierCode: String,
  flightNumber: String,
  aircraftCode: String,
  airline: { name: String, logo: String },
});

const FlightSchema = new mongoose.Schema({ duration: String, segments: [SegmentSchema] });

export const TICKET_EVENT_ACTIONS = [
  'EDITED_BEFORE_PAYMENT',
  'ORDER_STATUS_CHANGED',
  'DELIVERY_CHANGED',
  'RESERVATION_SENT',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
];

const TicketEventSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.ObjectId, ref: 'admin-user', default: null },
    byName: { type: String, default: null },
    action: { type: String, enum: TICKET_EVENT_ACTIONS, required: true },
    from: { type: String, default: null },
    to: { type: String, default: null },
    detail: { type: String, default: null },
  },
  { _id: false },
);

const TicketSchema = new mongoose.Schema(
  {
    fulfillmentHandoff: {
      type: new mongoose.Schema({
        environment: String,
        nextAttemptAt: Date,
        syncedAt: Date,
        revision: Number,
        status: String,
      }, { _id: false }),
      select: false,
    },
    fulfillmentDelivery: {
      type: new mongoose.Schema({
        attemptId: String,
        status: String,
        startedAt: Date,
        leaseUntil: Date,
        finishedAt: Date,
        sender: String,
        agentId: String,
        agentName: String,
        providerMessageId: String,
        file: { publicId: String, format: String, resourceType: String },
      }, { _id: false }),
      select: false,
    },
    sessionId: { type: String, default: uuidv4, unique: true },
    type: { type: String, enum: ['One Way', 'Return'], default: 'One Way' },
    passengers: [PassengerSchema],
    email: { type: String, required: true, match: /^\S+@\S+\.\S+$/ },
    phoneNumber: { code: { type: String }, digits: { type: String } },
    from: { type: String, required: true },
    to: { type: String, required: true },
    departureDate: { type: String, required: true },
    returnDate: { type: String },
    quantity: {
      adults: { type: Number },
      children: { type: Number },
      infants: { type: Number },
    },
    message: { type: String },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'],
      default: 'UNPAID',
    },
    paidAt: { type: Date, default: null },
    ticketValidity: { type: String, enum: TICKET_VALIDITIES, default: SHORTEST_VALIDITY },
    ticketDelivery: { immediate: { type: Boolean }, deliveryDate: { type: String } },
    adminDeliveryEmailSent: { type: Boolean, default: false },
    flightDetails: {
      departureFlight: FlightSchema,
      returnFlight: { type: FlightSchema, default: null },
    },
    totalAmount: { type: Number },
    currency: { type: String, default: 'AED', uppercase: true, trim: true },
    amountPaid: { currency: { type: String }, amount: { type: Number } },
    orderStatus: { type: String, enum: ['PENDING', 'DELIVERED', 'PROGRESS', 'REFUNDED'] },
    transactionId: { type: String },
    paymentIntentId: { type: String },
    paymentMethod: { type: String, enum: ['stripe', 'paypal'], default: 'stripe' },
    handledBy: { type: mongoose.Schema.ObjectId, ref: 'admin-user', default: null },
    reservationUrl: { type: String, default: null },
    reservationFile: {
      publicId: { type: String, default: null },
      format: { type: String, default: null },
      resourceType: { type: String, default: null },
    },
    reservationSentAt: { type: Date, default: null },
    affiliateId: { type: String, trim: true, default: null, match: [/^\d{9}$/, 'Affiliate ID must be exactly 9 digits'] },
    affiliateCapturedAt: { type: Date, default: null },
    affiliate: { type: mongoose.Schema.ObjectId, ref: 'affiliate', default: null },
    affiliateCommissionPercent: { type: Number, default: null, min: 0, max: 100 },
    affiliateCommission: {
      currency: { type: String, default: null, uppercase: true, trim: true },
      amount: { type: Number, default: null },
    },
    amountPaidBase: {
      currency: { type: String, default: null, uppercase: true, trim: true },
      amount: { type: Number, default: null },
      rate: { type: Number, default: null },
    },
    affiliatePayout: { type: mongoose.Schema.ObjectId, ref: 'affiliate-payout', default: null },
    refundedAt: { type: Date, default: null },
    refundedAmount: {
      currency: { type: String, default: null, uppercase: true, trim: true },
      amount: { type: Number, default: null, min: 0 },
    },
    events: { type: [TicketEventSchema], default: [] },
    attribution: attributionSchemaField(),
    openaiAttribution: {
      oppref: { type: String },
      obref: { type: String },
    },
    metaAttribution: {
      fbp: { type: String },
      fbc: { type: String },
      clientIp: { type: String },
      userAgent: { type: String },
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } },
);

TicketSchema.virtual('leadPassenger').get(function () {
  if (this.passengers?.length > 0) {
    const p = this.passengers[0];
    return `${p.title || ''} ${p.firstName || ''} ${p.lastName || ''}`.trim();
  }
  return null;
});

TicketSchema.index({ createdAt: -1 });
TicketSchema.index({ 'ticketDelivery.deliveryDate': 1, paymentStatus: 1 });
TicketSchema.index({ email: 1 });
TicketSchema.index({ orderStatus: 1 });
TicketSchema.index({ paymentStatus: 1 });
TicketSchema.index({ paymentStatus: 1, paidAt: -1 });
TicketSchema.index({ affiliateId: 1 });
TicketSchema.index({ affiliate: 1 });
TicketSchema.index({ affiliateCapturedAt: 1 });
TicketSchema.index({ affiliate: 1, paymentStatus: 1, paidAt: -1 });
TicketSchema.index({ affiliatePayout: 1 });

TicketSchema.index(
  { 'fulfillmentHandoff.environment': 1, 'fulfillmentHandoff.nextAttemptAt': 1 },
  { partialFilterExpression: { 'fulfillmentHandoff.nextAttemptAt': { $exists: true } } },
);

export default TicketSchema;
