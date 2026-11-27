'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Loader2, Upload, FileText } from 'lucide-react';
import { useSendReservation } from '../../hooks/dummy-tickets/useSendReservation';

function buildBody({ firstName, agentFirstName, label, website, useShortTemplate }) {
  const signOff = [agentFirstName || 'Team', website].filter(Boolean).join('\n');
  if (useShortTemplate) {
    return `Hi ${firstName || 'there'},

Thank you for choosing ${label}. Please find your flight reservation attached to this email.

Kind regards,
${signOff}`;
  }
  return `Hi ${firstName || 'there'},

Thank you for choosing ${label || 'us'}. Please find your flight reservation attached to this email.

If you also need a travel itinerary, hotel booking or travel insurance, feel free to reach out to us anytime.

If you spot an error in the name, routes, or dates, feel free to reach out to us and we'll fix it free of cost.

Kind regards,
${signOff}`;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function bodyToHtml(text, website, websiteUrl) {
  const safe = escapeHtml(text);
  const withBreaks = safe.split('\n').map((l) => l || '&nbsp;').join('<br>');
  if (!website || !websiteUrl) return withBreaks;
  return withBreaks.replace(website, `<a href="${websiteUrl}">${website}</a>`);
}

export default function SendReservationModal({ open, onClose, ticket, agentName, brand, previewOnly = false, send, onSendSettled }) {
  const firstName = ticket?.passengers?.[0]?.firstName || '';
  const agentFirstName = (agentName || '').trim().split(/\s+/)[0] || '';
  const label = brand?.label || '';
  const website = brand?.website || '';
  const websiteUrl = brand?.websiteUrl || '';
  const useShortTemplate = Boolean(brand?.senderEmail);

  const defaultBody = useMemo(
    () => buildBody({ firstName, agentFirstName, label, website, useShortTemplate }),
    [firstName, agentFirstName, label, website, useShortTemplate],
  );

  const subjectLine = label ? `Your Flight Reservation — ${label}` : 'Your Flight Reservation';
  const [subject, setSubject] = useState(subjectLine);
  const [body, setBody] = useState(defaultBody);
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);

  const { sendReservationAsync, isSending } = useSendReservation({ send, onSettled: onSendSettled });

  useEffect(() => {
    if (open) {
      setSubject(subjectLine);
      setBody(defaultBody);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [open, defaultBody, subjectLine]);

  if (!open) return null;

  const customerEmail = ticket?.email || '';
  const canSubmit = !previewOnly && !isSending && subject.trim() && body.trim() && file && file.size <= 10 * 1024 * 1024 && customerEmail;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    try {
      await sendReservationAsync({
        sessionId: ticket.sessionId,
        subject: subject.trim(),
        body,
        bodyHtml: bodyToHtml(body, website, websiteUrl),
        file,
      });
      onClose();
    } catch {
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="text-base font-bold text-gray-900">{previewOnly ? 'Reservation email preview' : 'Send Reservation'}</h3>
            {brand?.senderEmail && (
              <p className="text-xs text-gray-600 mt-0.5">From: <span className="font-semibold">{brand.senderEmail}</span></p>
            )}
            <p className="text-xs text-gray-400 mt-0.5">
              To: <span className="font-semibold text-gray-600">{customerEmail || '(no email on file)'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              Subject
            </label>
            <input
              type="text"
              readOnly={previewOnly}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              Body
            </label>
            <textarea
              readOnly={previewOnly}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={14}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono"
              required
            />
          </div>

          {!previewOnly && <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              Reservation PDF
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl cursor-pointer hover:bg-gray-100 transition">
                <Upload size={13} />
                {file ? 'Replace file' : 'Choose file'}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
              {file && (
                <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
                  <FileText size={12} /> {file.name} <span className="text-gray-300">({Math.round(file.size / 1024)} KB)</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              Max 10 MB. PDF only. Uploaded to Cloudinary and attached to the email.
            </p>
          </div>}
        </form>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50/50">
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="px-3 py-2 text-xs font-semibold text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 rounded-xl transition disabled:opacity-40"
          >
            {previewOnly ? 'Close' : 'Cancel'}
          </button>
          {!previewOnly && <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-primary-600 hover:bg-primary-700 rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSending && <Loader2 size={12} className="animate-spin" />}
            Send Reservation
          </button>}
        </div>
      </div>
    </div>
  );
}
