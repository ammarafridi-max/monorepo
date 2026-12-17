import mongoose from 'mongoose';
import { getOrRegisterModel } from '@travel-suite/utils/model';

const objectId = mongoose.Schema.Types.ObjectId;
const scope = { businessNumberId: { type: String, required: true } };

export function createInboxModels(db) {
  const contact = new mongoose.Schema({
    ...scope, waId: String, phone: String, name: String, searchName: String,
    savedName: String, savedSearchName: String, savedBy: objectId, tagIds: [objectId],
  }, { timestamps: true });
  contact.index({ businessNumberId: 1, waId: 1 }, { unique: true });
  contact.index({ businessNumberId: 1, tagIds: 1 });

  const conversation = new mongoose.Schema({
    ...scope, contactId: objectId, lastInboundAt: Date, lastMessageAt: Date,
    preview: String, previewMessageId: objectId,
    inboundCount: { type: Number, default: 0 }, readThrough: { type: Number, default: 0 },
    mutedBy: { type: [objectId], default: undefined },
  });
  conversation.index({ businessNumberId: 1, contactId: 1 }, { unique: true });
  conversation.index({ businessNumberId: 1, lastMessageAt: -1, _id: -1 });

  const message = new mongoose.Schema({
    ...scope, conversationId: objectId, wamid: String, clientRequestId: String, direction: String,
    type: String, text: String, sentAt: Date, inboundSequence: Number, sentBy: objectId,
    status: String, statusRank: Number, statusAt: Date, errorCode: String,
    contextWamid: String, replyToId: String, staffReaction: String, customerReaction: String,
    media: {
      mediaId: String, mimeType: String, filename: String, bytes: Number,
      publicId: String, resourceType: String, format: String, seconds: Number, storeFailedAt: Date,
    },
    location: { latitude: Number, longitude: Number, name: String, address: String },
    template: {
      templateId: objectId, name: String, language: String, displayName: String, footer: String,
      buttons: { type: [String], default: undefined },
    },
  });
  message.index({ businessNumberId: 1, conversationId: 1, sentAt: -1, _id: -1 });
  message.index({ businessNumberId: 1, 'template.templateId': 1, sentAt: -1 }, {
    partialFilterExpression: { 'template.templateId': { $exists: true } },
  });
  message.index({ businessNumberId: 1, wamid: 1 }, {
    unique: true, partialFilterExpression: { wamid: { $type: 'string' } },
  });
  message.index({ businessNumberId: 1, clientRequestId: 1 }, {
    unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } },
  });

  const status = new mongoose.Schema({
    ...scope, wamid: String, status: String, statusRank: Number, statusAt: Date, errorCode: String,
    expiresAt: Date,
  });
  status.index({ businessNumberId: 1, wamid: 1 }, { unique: true });
  status.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

  const session = new mongoose.Schema({
    ...scope, tokenHash: String, userId: objectId, passwordVersion: Date, expiresAt: Date,
    pushToken: String,
  });
  session.index({ businessNumberId: 1, tokenHash: 1 }, { unique: true });
  session.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  session.index({ businessNumberId: 1, pushToken: 1 }, {
    unique: true, partialFilterExpression: { pushToken: { $type: 'string' } },
  });

  const quickReply = new mongoose.Schema({
    ...scope, title: String, text: String, createdBy: objectId, updatedBy: objectId,
  }, { timestamps: true });
  quickReply.index({ businessNumberId: 1, title: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

  const place = new mongoose.Schema({
    ...scope, name: String, address: String, latitude: Number, longitude: Number,
    createdBy: objectId, updatedBy: objectId,
  }, { timestamps: true });
  place.index({ businessNumberId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

  const tag = new mongoose.Schema({
    ...scope, name: String, color: String, createdBy: objectId, updatedBy: objectId,
  }, { timestamps: true });
  tag.index({ businessNumberId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

  const template = new mongoose.Schema({
    ...scope, name: String, language: String, displayName: String, category: String,
    body: String, footer: String, buttons: { type: [String], default: undefined },
    variables: [{ _id: false, label: String, example: String, fill: String }],
    metaId: String, status: String, rejectedReason: String, sendable: Boolean, createdBy: objectId,
  }, { timestamps: true });
  template.index({ businessNumberId: 1, name: 1, language: 1 }, { unique: true });

  return {
    Template: getOrRegisterModel(db, 'wa-inbox-template', template),
    Contact: getOrRegisterModel(db, 'wa-inbox-contact', contact),
    Conversation: getOrRegisterModel(db, 'wa-inbox-conversation', conversation),
    Message: getOrRegisterModel(db, 'wa-inbox-message', message),
    Status: getOrRegisterModel(db, 'wa-inbox-status', status),
    Session: getOrRegisterModel(db, 'wa-inbox-session', session),
    QuickReply: getOrRegisterModel(db, 'wa-inbox-quick-reply', quickReply),
    Place: getOrRegisterModel(db, 'wa-inbox-place', place),
    Tag: getOrRegisterModel(db, 'wa-inbox-tag', tag),
  };
}
