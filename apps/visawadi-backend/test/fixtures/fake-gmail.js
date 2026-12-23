const notFound = (what) => {
  const error = new Error(`${what} not found`);
  error.httpStatus = 404;
  return error;
};

const b64 = (text) => Buffer.from(text).toString('base64url');

export function createFakeGmail({ mailbox }) {
  const threads = new Map();
  const attachments = new Map();
  const history = [];
  const sent = [];
  const modified = [];
  const watches = [];
  let historyCounter = 100;
  let idCounter = 0;
  let historyFloor = 0;
  let failNext = null;
  let failAfter = null;

  const record = (kind, message, extra = {}) => {
    historyCounter += 1;
    history.push({ id: String(historyCounter), [kind]: [{ message: { id: message.id, threadId: message.threadId }, ...extra }] });
  };

  const maybeFail = (name) => {
    if (failNext?.name !== name) return;
    const { error } = failNext;
    failNext = null;
    throw error;
  };

  const headerList = (map) => Object.entries(map).filter(([, value]) => value !== undefined && value !== null)
    .map(([name, value]) => ({ name, value: String(value) }));

  function addMessage({ threadId, headers, text, html, labelIds, files = [], at, bodyAsAttachment = false }) {
    idCounter += 1;
    const id = `msg-${idCounter}`;
    const thread = threadId ?? `thr-${idCounter}`;
    const bodyParts = [];
    if (text !== undefined) bodyParts.push({ mimeType: 'text/plain', body: { data: b64(text), size: text.length } });
    if (html !== undefined && bodyAsAttachment) {
      const attachmentId = `body-${idCounter}`;
      attachments.set(attachmentId, Buffer.from(html));
      bodyParts.push({ mimeType: 'text/html', filename: '', body: { attachmentId, size: html.length } });
    } else if (html !== undefined) bodyParts.push({ mimeType: 'text/html', body: { data: b64(html), size: html.length } });
    const fileParts = files.map((file, index) => {
      const attachmentId = `att-${idCounter}-${index}`;
      attachments.set(attachmentId, Buffer.from(file.content));
      return { mimeType: file.mimeType, filename: file.filename, body: { attachmentId, size: Buffer.byteLength(file.content) } };
    });
    const message = {
      id, threadId: thread, labelIds: [...labelIds], internalDate: String(at ?? Date.now() + idCounter),
      payload: {
        mimeType: fileParts.length ? 'multipart/mixed' : 'multipart/alternative',
        headers: headerList({ 'Message-ID': `<${id}@fake.test>`, ...headers }),
        parts: fileParts.length ? [{ mimeType: 'multipart/alternative', parts: bodyParts }, ...fileParts] : bodyParts,
      },
    };
    if (!threads.has(thread)) threads.set(thread, []);
    threads.get(thread).push(message);
    record('messagesAdded', message);
    return { threadId: thread, messageId: id };
  }

  function changeLabels(threadId, { add = [], remove = [] }) {
    const messages = threads.get(threadId);
    if (!messages) throw notFound('Thread');
    for (const message of messages) {
      const before = new Set(message.labelIds);
      message.labelIds = [...new Set([...message.labelIds.filter((label) => !remove.includes(label)), ...add])];
      const removed = remove.filter((label) => before.has(label));
      const added = add.filter((label) => !before.has(label));
      if (removed.length) record('labelsRemoved', message, { labelIds: removed });
      if (added.length) record('labelsAdded', message, { labelIds: added });
    }
  }

  const gmail = {
    mailbox,
    async getProfile() {
      maybeFail('getProfile');
      return { emailAddress: mailbox, historyId: String(historyCounter) };
    },
    async watch({ topicName }) {
      maybeFail('watch');
      watches.push(topicName);
      return { historyId: String(historyCounter), expiration: new Date(Date.now() + 7 * 86_400_000) };
    },
    async history({ startHistoryId, pageToken }) {
      maybeFail('history');
      if (Number(startHistoryId) < historyFloor) throw notFound('History');
      const entries = history.filter((entry) => Number(entry.id) > Number(startHistoryId));
      const offset = Number(pageToken ?? 0);
      const page = entries.slice(offset, offset + 3);
      const nextPageToken = offset + 3 < entries.length ? String(offset + 3) : undefined;
      return { history: page, historyId: String(historyCounter), nextPageToken };
    },
    async listThreads({ labelIds = [], pageToken } = {}) {
      maybeFail('listThreads');
      const ids = [...threads.entries()]
        .filter(([, messages]) => labelIds.every((label) => messages.some((message) => message.labelIds.includes(label))))
        .map(([id]) => ({ id }));
      const offset = Number(pageToken ?? 0);
      return { threads: ids.slice(offset, offset + 2), nextPageToken: offset + 2 < ids.length ? String(offset + 2) : undefined };
    },
    async getThread(id) {
      maybeFail('getThread');
      const messages = threads.get(id);
      if (!messages) throw notFound('Thread');
      return { id, messages: structuredClone(messages) };
    },
    async getAttachment({ attachmentId }) {
      maybeFail('getAttachment');
      const bytes = attachments.get(attachmentId);
      if (!bytes) throw notFound('Attachment');
      return Buffer.from(bytes);
    },
    async modifyThread({ id, addLabelIds = [], removeLabelIds = [] }) {
      maybeFail('modifyThread');
      modified.push({ id, addLabelIds, removeLabelIds });
      changeLabels(id, { add: addLabelIds, remove: removeLabelIds });
    },
    async send({ raw, threadId }) {
      maybeFail('send');
      const mime = Buffer.from(raw, 'base64url').toString('utf8');
      sent.push({ raw, threadId, mime });
      const header = (name) => new RegExp(`^${name}: (.*)\\r$`, 'mi').exec(mime)?.[1];
      const { messageId } = addMessage({
        threadId,
        headers: { From: header('From'), To: header('To'), Cc: header('Cc'), Subject: header('Subject'), 'In-Reply-To': header('In-Reply-To'), References: header('References') },
        text: 'sent from app', labelIds: ['SENT'],
      });
      const stored = threads.get(threadId).at(-1);
      const sentId = header('Message-ID');
      if (sentId) stored.payload.headers = stored.payload.headers.map((item) => (item.name === 'Message-ID' ? { ...item, value: sentId } : item));
      if (failAfter?.name === 'send') {
        const { error } = failAfter;
        failAfter = null;
        throw error;
      }
      return { id: messageId, threadId };
    },
    async findByMessageId(messageIdHeader) {
      maybeFail('findByMessageId');
      for (const messages of threads.values()) {
        const found = messages.find((message) => message.payload.headers.some((item) => item.name === 'Message-ID' && item.value === messageIdHeader));
        if (found) return found.id;
      }
      return null;
    },
  };

  return {
    gmail, sent, modified, watches,
    deliver({ from = 'Ahmed Khan <ahmed@example.test>', to = mailbox, cc, subject = 'Visa question', text = 'Hello there', html, headers = {}, labelIds = ['INBOX', 'UNREAD', 'CATEGORY_PERSONAL'], threadId, files, at, bodyAsAttachment } = {}) {
      return addMessage({ threadId, headers: { From: from, To: to, Cc: cc, Subject: subject, ...headers }, text, html, labelIds, files, at, bodyAsAttachment });
    },
    archive: (threadId) => changeLabels(threadId, { remove: ['INBOX'] }),
    unarchive: (threadId) => changeLabels(threadId, { add: ['INBOX'] }),
    markRead: (threadId) => changeLabels(threadId, { remove: ['UNREAD'] }),
    expireHistory() { historyFloor = historyCounter; },
    failNext(name, error) { failNext = { name, error }; },
    failAfter(name, error) { failAfter = { name, error }; },
    thread: (threadId) => threads.get(threadId),
  };
}
