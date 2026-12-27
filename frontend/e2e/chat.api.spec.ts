import type { APIRequestContext } from '@playwright/test';
import { test, expect } from './fixtures';

test('chat counts follow the reader, only acknowledged incoming messages and the requested thread', async ({ accounts }) => {
  const vera = await accounts.create();
  const alba = await accounts.create();
  const nil = await accounts.create();
  const create = async (id: number, title: string) => {
    const response = await vera.api.post('chat/conversations', { data: { participantIds: [id], title } });
    expect(response.ok()).toBe(true);
    return (await response.json()).data;
  };
  const send = async (api: APIRequestContext, thread: number) => {
    const response = await api.post(`chat/conversations/${thread}/messages`, { data: { content: 'Fictional local fixture' } });
    expect(response.ok()).toBe(true);
    return (await response.json()).data.id;
  };
  const counts = async (api: APIRequestContext) => {
    const rows = (await (await api.get('chat/conversations')).json()).data as { id: number; unreadCount: number }[];
    const total = (await (await api.get('chat/messages/unread/count')).json()).data.count;
    expect(total).toBe(rows.reduce((sum, row) => sum + row.unreadCount, 0));
    return Object.fromEntries(rows.map(row => [row.id, row.unreadCount]));
  };
  const read = (api: APIRequestContext, id: number) => api.put(`chat/messages/${id}/read`);
  const a = (await create(alba.id, 'Paseos')).id;
  const b = (await create(nil.id, 'Visitas')).id;
  const first = await send(alba.api, a);
  const last = await send(alba.api, a);
  const third = await send(nil.api, b);
  const own = await send(vera.api, a);
  expect(await counts(vera.api)).toEqual({ [a]: 2, [b]: 1 });
  expect(await counts(alba.api)).toEqual({ [a]: 1 });
  expect((await create(alba.id, 'Paseos')).unreadCount).toBe(2);
  expect((await read(nil.api, first)).status()).toBe(404);
  expect((await nil.api.get(`chat/conversations/${a}/messages`)).status()).toBe(404);
  expect((await vera.api.get(`chat/conversations/${a}/messages?before=${third}`)).status()).toBe(400);
  await read(vera.api, own);
  expect(await counts(vera.api)).toEqual({ [a]: 2, [b]: 1 });
  await read(vera.api, first);
  expect(await counts(vera.api)).toEqual({ [a]: 1, [b]: 1 });
  const result = await vera.api.get(`chat/conversations/${a}/messages?latest=1`);
  expect((await result.json()).data.map((m: { isRead: boolean }) => m.isRead)).toEqual([true, false, true]);
  await read(vera.api, last);
  await read(vera.api, first);
  expect(await counts(vera.api)).toEqual({ [a]: 0, [b]: 1 });
  await read(vera.api, third);
  expect(await counts(vera.api)).toEqual({ [a]: 0, [b]: 0 });
  expect(await counts(alba.api)).toEqual({ [a]: 1 });
});
