import assert from 'node:assert/strict';
import test from 'node:test';
import { createConversationService } from '../src/service.js';
import { createConversationRouter } from '../src/router.js';

test('shared inbox keeps the web inbox routes and admin/agent role gate', () => {
  const controller = new Proxy({}, { get: () => () => {} });
  let roles;
  const router = createConversationRouter({
    controller, auth: { protect() {}, restrictTo(...args) { roles = args; return () => {}; } },
  });
  assert.deepEqual(roles, ['admin', 'agent']);
  const routes = router.stack.filter(({ route }) => route).map(({ route }) => `${Object.keys(route.methods)[0]} ${route.path}`);
  assert.deepEqual(routes, [
    'get /saved-replies', 'post /saved-replies', 'patch /saved-replies/:id', 'delete /saved-replies/:id',
    'get /agents', 'get /media/:messageId', 'get /', 'get /:waId', 'patch /:waId/read',
    'post /:waId/claim', 'patch /:waId/assign', 'post /:waId/messages', 'post /:waId/messages/media',
  ]);
});

test('shared inbox still sends by waId and stores Meta acceptance as SENT', async () => {
  const calls = [];
  const service = createConversationService({
    Conversation: {
      async findOne(query) {
        assert.deepEqual(query, { waId: 'fixture-wa' });
        return { _id: 'fixture-thread', lastInboundAt: new Date(), assignedTo: 'fixture-agent' };
      },
      async updateOne(selector, update) { calls.push({ selector, update }); },
    },
    Message: { async create(message) { return message; } },
    whatsapp: {
      isConfigured: () => true,
      async sendText(payload) {
        assert.deepEqual(payload, { to: 'fixture-wa', text: 'Hello', replyToWamid: null });
        return { wamid: 'fixture-result' };
      },
    },
  });
  const reply = await service.sendMessage({ waId: 'fixture-wa', text: ' Hello ', sentBy: 'fixture-agent' });
  assert.equal(reply.wamid, 'fixture-result');
  assert.equal(reply.status, 'SENT');
  assert.equal(calls[0].update.$set.lastMessagePreview, 'Hello');
});
