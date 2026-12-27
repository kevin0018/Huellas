import { test, expect, createPet, apiURL } from './fixtures';

const eventInput = { type: 'GENERAL_CHECKUP', title: 'E2E annual checkup', occurredAt: '2026-01-10T12:00:00.000Z' };

test('HTTP ownership protects pets, events, documents, appointments and reminders in MySQL', async ({ accounts, playwright }) => {
  const owner = await accounts.create();
  const stranger = await accounts.create();
  const pet = await createPet(owner.api, { ownerId: stranger.id, allergies: 'Private allergy' });
  const mine = await (await owner.api.get('owners/my-pets')).json();
  expect(mine).toEqual(expect.arrayContaining([expect.objectContaining({ id: pet.id })]));
  expect(await (await stranger.api.get('owners/my-pets')).json()).toEqual([]);
  const anonymous = await playwright.request.newContext({ baseURL: apiURL });
  try { expect((await anonymous.get(`pets/${pet.id}`)).status()).toBe(401); }
  finally { await anonymous.dispose(); }

  for (const path of [`pets/${pet.id}`, `pets/${pet.id}/health-events`, `pets/${pet.id}/health-shares`, `pets/${pet.id}/procedures`]) {
    expect((await stranger.api.get(path)).status()).toBe(403);
  }
  expect((await stranger.api.patch(`pets/${pet.id}`, { data: { name: 'Intruder' } })).status()).toBe(403);
  expect((await stranger.api.delete(`pets/${pet.id}`)).status()).toBe(403);
  expect((await stranger.api.post(`pets/${pet.id}/health-events`, { data: eventInput })).status()).toBe(403);
  const created = await owner.api.post(`pets/${pet.id}/health-events`, { data: eventInput });
  expect(created.status()).toBe(201);
  const event = await created.json();
  expect((await stranger.api.put(`health-events/${event.id}`, { data: { ...eventInput, title: 'Intruder' } })).status()).toBe(404);
  expect((await stranger.api.delete(`health-events/${event.id}`)).status()).toBe(404);
  expect(await (await owner.api.get(`pets/${pet.id}/health-events`)).json()).toEqual(expect.arrayContaining([expect.objectContaining({ id: event.id, title: eventInput.title })]));

  const document = await owner.api.post(`pets/${pet.id}/health-documents`, { data: { fileName: 'report.pdf', mimeType: 'application/pdf', contentBase64: Buffer.from('%PDF-1.4\nE2E report').toString('base64'), healthEventId: event.id } });
  expect(document.status()).toBe(201);
  const { id: documentId } = await document.json();
  expect((await stranger.api.get(`health-documents/${documentId}`)).status()).toBe(404);
  expect((await stranger.api.delete(`health-documents/${documentId}`)).status()).toBe(404);
  expect((await owner.api.get(`health-documents/${documentId}`)).ok()).toBe(true);

  const appointmentInput = { petId: pet.id, date: '2028-06-15T10:00:00.000Z', reason: 'GENERAL_CHECKUP', status: 'scheduled' };
  const deniedAppointment = await stranger.api.post('appointments', { data: appointmentInput });
  expect(deniedAppointment.status()).toBe(400);
  expect(await deniedAppointment.json()).toEqual({ error: 'Pet not found or does not belong to this owner' });
  const appointmentResponse = await owner.api.post('appointments', { data: appointmentInput });
  expect(appointmentResponse.status()).toBe(201);
  const appointment = await appointmentResponse.json();
  for (const method of ['get', 'delete'] as const) expect((await stranger.api[method](`appointments/${appointment.id}`)).status()).toBe(404);
  expect((await stranger.api.put(`appointments/${appointment.id}`, { data: { ...appointmentInput, status: 'cancelled' } })).status()).toBe(404);
  expect((await owner.api.get(`appointments/${appointment.id}`)).ok()).toBe(true);

  const feed = await (await owner.api.get('reminders')).json();
  const reminder = feed.reminders.find((item: { petId: number; source: string }) => item.petId === pet.id && item.source === 'APPOINTMENT');
  expect(reminder).toBeDefined();
  expect((await stranger.api.patch(`reminders/${reminder.id}`, { data: { action: 'complete' } })).status()).toBe(404);
  expect((await owner.api.patch(`reminders/${reminder.id}`, { data: { action: 'complete' } })).status()).toBe(204);
});

test('public health shares expose selected sections only and become unavailable after owner revocation', async ({ accounts, playwright }) => {
  const owner = await accounts.create();
  const stranger = await accounts.create();
  const pet = await createPet(owner.api, { microchipCode: 'Chip-123', allergies: 'Private allergy', notes: 'Private pet notes' });
  for (const endpoint of ['health-shares', 'health-export']) {
    const path = `pets/${pet.id}/${endpoint}`;
    const denied = await stranger.api.post(path, { data: { sections: ['identity'] } });
    expect(denied.status()).toBe(403);
    expect(denied.headers()['cache-control']).toBe('private, no-store');
    for (const data of [{}, { sections: 'identity' }, { sections: [] }, { sections: ['events', 'invalid'] }]) {
      expect((await owner.api.post(path, { data })).status()).toBe(400);
    }
  }
  expect(await (await owner.api.get(`pets/${pet.id}/health-shares`)).json()).toEqual([]);
  const shareResponse = await owner.api.post(`pets/${pet.id}/health-shares`, { data: { sections: ['identity'], expiresInHours: 1 } });
  expect(shareResponse.status()).toBe(201);
  expect(shareResponse.headers()['cache-control']).toBe('private, no-store');
  const share = await shareResponse.json();
  const list = await owner.api.get(`pets/${pet.id}/health-shares`);
  expect(list.headers()['cache-control']).toBe('private, no-store');
  expect(await list.json()).toEqual([{ id: share.id, createdAt: expect.any(String), expiresAt: share.expiresAt, revokedAt: null }]);
  const anonymous = await playwright.request.newContext({ baseURL: apiURL });
  try {
    const published = await anonymous.get(`shared-health/${share.token}`);
    expect(published.status()).toBe(200);
    expect(published.headers()['cache-control']).toBe('private, no-store');
    const html = await published.text();
    expect(html).toContain('Miso E2E');
    expect(html).toContain('Chip-123');
    expect(html).not.toContain('Private allergy');
    expect(html).not.toContain('E2E Owner');
    expect((await stranger.api.delete(`health-shares/${share.id}`)).status()).toBe(404);
    expect((await anonymous.get(`shared-health/${share.token}`)).status()).toBe(200);
    expect((await owner.api.delete(`health-shares/${share.id}`)).status()).toBe(204);
    const revoked = await anonymous.get(`shared-health/${share.token}`);
    expect(revoked.status()).toBe(404);
    expect(revoked.headers()['cache-control']).toBe('private, no-store');
    expect(await revoked.text()).not.toContain(pet.name);

    await test.step('omit identity, unrelated records and withdrawn data from a live link', async () => {
      const path = `pets/${pet.id}`;
      const event = await owner.api.post(`${path}/health-events`, { data: { ...eventInput, notes: 'Test <note>' } });
      expect(event.status()).toBe(201);
      const { id } = await event.json();
      const attachment = await owner.api.post(`${path}/health-documents`, { data: {
        fileName: 'Private.pdf', mimeType: 'application/pdf', contentBase64: Buffer.from('%PDF-1.4\nPrivate report').toString('base64'), healthEventId: id,
      } });
      expect(attachment.status()).toBe(201);
      for (const data of [
        { ...eventInput, title: 'Outside period', occurredAt: '2026-01-09T23:59:59.999Z' },
        { ...eventInput, title: 'Future visit', occurredAt: '2026-01-11T00:00:00.000Z' },
        { ...eventInput, title: 'Private vaccine', type: 'VACCINATION' },
      ]) expect((await owner.api.post(`${path}/health-events`, { data })).status()).toBe(201);
      const data = { sections: ['critical', 'events'], periodFrom: '2026-01-10T00:00:00.000Z', periodTo: '2026-01-10T23:59:59.999Z' };
      const download = await owner.api.post(`${path}/health-export`, { data });
      expect(download.status()).toBe(200);
      expect(download.headers()['cache-control']).toBe('private, no-store');
      const html = await download.text();
      for (const value of ['Private allergy', eventInput.title, 'Test &lt;note&gt;']) expect(html).toContain(value);
      for (const value of [pet.name, 'Chip-123', 'E2E Owner', owner.email, 'Private pet notes', 'Private.pdf', 'Outside period', 'Future visit', 'Private vaccine']) {
        expect(html).not.toContain(value);
      }
      const vaccines = await owner.api.post(`${path}/health-export`, { data: { sections: ['vaccinations'] } });
      expect(await vaccines.text()).toContain('Private vaccine');
      expect(await vaccines.text()).not.toContain(eventInput.title);
      const created = await owner.api.post(`${path}/health-shares`, { data });
      expect(created.status()).toBe(201);
      const url = `shared-health/${(await created.json()).token}`;
      expect(await (await anonymous.get(url)).text()).toBe(html);
      expect((await owner.api.delete(`health-events/${id}`)).ok()).toBe(true);
      expect((await owner.api.patch(path, { data: { allergies: null } })).ok()).toBe(true);
      const updated = await anonymous.get(url);
      expect(updated.status()).toBe(200);
      expect(await updated.text()).not.toMatch(/Private allergy|E2E annual checkup|Test &lt;note&gt;/);
      expect((await owner.api.delete(path)).ok()).toBe(true);
      expect((await anonymous.get(url)).status()).toBe(404);
    });
  } finally { await anonymous.dispose(); }
});
