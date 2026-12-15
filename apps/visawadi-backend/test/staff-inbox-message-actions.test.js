import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createApi } from '../../staff-inbox-mobile/src/api.js';
import { createFixture, fixtureUser } from './fixtures/staff-inbox.js';

const uri = process.env.VISAWADI_INBOX_TEST_MONGO_URI;
const fixtureOption = { skip: !uri && 'Set VISAWADI_INBOX_TEST_MONGO_URI to a local replica set' };
const post = (body) => ({ method: 'POST', body });
const put = (body) => ({ method: 'PUT', body });

test('staff quote messages and react, and customer reactions and quotes are recorded', fixtureOption, async (t) => {
  const fixture = await createFixture({ uri });
  t.after(() => fixture.close());
  const { origin, envelope, postWebhook, sent, reactions } = fixture;
  const { token } = await createApi({ origin })('/session/login', post(fixtureUser));
  const api = createApi({ origin, token });
  const from = '15550100000';
  const inbound = (id, extra = {}) => postWebhook(envelope({
    contacts: [{ wa_id: from, profile: { name: 'Fixture Traveller' } }],
    messages: [{ id, from, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: `Text ${id}` }, ...extra }],
  }));

  assert.equal((await inbound('wamid.question')).status, 200);
  const [{ id: conversationId }] = (await api('/conversations')).items;
  const thread = () => api(`/conversations/${conversationId}`);
  const question = (await thread()).items[0];
  assert.equal(question.reactable, true);
  assert.equal(question.replyTo, null);

  const reply = await api(`/conversations/${conversationId}/replies`, post({
    text: 'Here is the answer', clientRequestId: randomUUID(), replyTo: question.id,
  }));
  assert.equal(sent.at(-1).replyToWamid, 'wamid.question');
  assert.equal(reply.replyTo.text, 'Text wamid.question');
  const quotedReply = (await thread()).items.find((message) => message.id === reply.id);
  assert.equal(quotedReply.replyTo.id, question.id);

  await assert.rejects(api(`/conversations/${conversationId}/replies`, post({
    text: 'Bad quote', clientRequestId: randomUUID(), replyTo: '0123456789abcdef01234567',
  })), { status: 404 });
  await assert.rejects(api(`/conversations/${conversationId}/replies`, post({
    text: 'Bad quote', clientRequestId: randomUUID(), replyTo: 'nope',
  })), { status: 404 });

  const reaction = `/conversations/${conversationId}/messages/${question.id}/reaction`;
  const liked = await api(reaction, put({ emoji: '👍' }));
  assert.equal(liked.staffReaction, '👍');
  assert.deepEqual(reactions.at(-1), { to: from, wamid: 'wamid.question', emoji: '👍' });
  assert.equal((await api(reaction, put({ emoji: '❤️' }))).staffReaction, '❤️');
  assert.equal((await api(reaction, put({ emoji: '' }))).staffReaction, null);
  await assert.rejects(api(reaction, put({ emoji: 'hello' })), { status: 400 });
  await assert.rejects(api(reaction, put({})), { status: 400 });
  await assert.rejects(api(`/conversations/${conversationId}/messages/nope/reaction`, put({ emoji: '👍' })), { status: 404 });

  const before = (await api('/conversations')).items[0].unreadCount;
  assert.equal((await inbound('wamid.customer-reaction', {
    type: 'reaction', text: undefined, reaction: { message_id: 'wamid.question', emoji: '🙏' },
  })).status, 200);
  let items = (await thread()).items;
  assert.equal(items.find((message) => message.id === question.id).customerReaction, '🙏');
  assert.equal(items.some((message) => message.type === 'reaction'), false);
  assert.equal((await api('/conversations')).items[0].unreadCount, before);
  await inbound('wamid.customer-unreact', { type: 'reaction', text: undefined, reaction: { message_id: 'wamid.question' } });
  assert.equal((await thread()).items.find((message) => message.id === question.id).customerReaction, null);

  await inbound('wamid.follow-up', { context: { from, id: 'wamid.question' } });
  items = (await thread()).items;
  assert.equal(items.find((message) => message.text === 'Text wamid.follow-up').replyTo.id, question.id);
});
