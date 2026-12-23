import mongoose from 'mongoose';
import { getOrRegisterModel } from '@travel-suite/utils/model';

const objectId = mongoose.Schema.Types.ObjectId;
const address = new mongoose.Schema({ name: String, email: String }, { _id: false });

export function createStaffMailModels(db) {
  const thread = new mongoose.Schema({
    mailbox: { type: String, required: true },
    gmailThreadId: String, subject: String, customerEmail: String, customerName: String,
    participants: [String], snippet: String, lastMessageAt: Date,
    inInbox: Boolean, unread: Boolean, automated: Boolean, messageCount: Number, searchText: String,
  });
  thread.index({ mailbox: 1, gmailThreadId: 1 }, { unique: true });
  thread.index({ mailbox: 1, inInbox: 1, lastMessageAt: -1, _id: -1 });

  const message = new mongoose.Schema({
    mailbox: { type: String, required: true },
    threadId: objectId, gmailMessageId: String, gmailThreadId: String, labelIds: [String],
    direction: String, from: address, to: [address], cc: [address], replyTo: address,
    subject: String, sentAt: Date, messageIdHeader: String, references: String,
    text: String, quoted: String,
    attachments: [{ _id: false, attachmentId: String, filename: String, mimeType: String, bytes: Number }],
    automated: Boolean, sentBy: objectId, clientRequestId: String, sendState: String,
  });
  message.index({ mailbox: 1, gmailMessageId: 1 }, {
    unique: true, partialFilterExpression: { gmailMessageId: { $type: 'string' } },
  });
  message.index({ mailbox: 1, clientRequestId: 1 }, {
    unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } },
  });
  message.index({ mailbox: 1, threadId: 1, sentAt: 1 });

  const state = new mongoose.Schema({
    mailbox: { type: String, required: true },
    historyId: String, watchExpiresAt: Date, lockedUntil: Date, lastSyncedAt: Date, rerun: Boolean,
  });
  state.index({ mailbox: 1 }, { unique: true });

  return {
    MailThread: getOrRegisterModel(db, 'mail-inbox-thread', thread),
    MailMessage: getOrRegisterModel(db, 'mail-inbox-message', message),
    MailState: getOrRegisterModel(db, 'mail-inbox-state', state),
  };
}
