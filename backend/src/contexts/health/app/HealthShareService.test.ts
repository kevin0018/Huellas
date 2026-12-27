import type { PrismaClient } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HealthShareService } from './HealthShareService.js';

const share = { pet_id: 7, created_by: 3, sections: ['critical'], period_from: null, period_to: null };

function fixture() {
  const findFirst = vi.fn().mockResolvedValue(share);
  const findUnique = vi.fn().mockResolvedValue({ allergies: 'Test allergy' });
  const create = vi.fn().mockImplementation(({ data }) => ({ id: 1, expires_at: data.expires_at }));
  const service = new HealthShareService({
    healthShare: { findFirst, create }, pet: { findUnique },
  } as unknown as PrismaClient);
  return { service, findFirst, findUnique, create };
}

describe('health share access', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('stores only a token hash and requires a strictly future expiry on every visit', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
    const { service, findFirst, findUnique, create } = fixture();
    const { token, expiresAt } = await service.create(7, 3, { sections: ['critical'], periodFrom: null, periodTo: null }, 1);
    expect(expiresAt).toEqual(new Date('2026-01-01T11:00:00Z'));
    const { data } = create.mock.calls[0][0];
    expect(JSON.stringify(data)).not.toContain(token);
    findFirst.mockImplementation(({ where }) => expiresAt > where.expires_at.gt ? share : null);
    expect(await service.view(token)).toContain('Test allergy');
    vi.setSystemTime(expiresAt);
    expect(await service.view(token)).toBeNull();
    expect(findFirst.mock.lastCall?.[0].where).toEqual({ token_hash: data.token_hash, revoked_at: null, expires_at: { gt: expiresAt } });
    expect(findUnique).toHaveBeenCalledOnce();
  });

  it('reads only the selected fields and stops rendering if the creator loses ownership', async () => {
    const { service, findUnique } = fixture();
    findUnique.mockResolvedValue(null);
    expect(await service.view('fixture')).toBeNull();
    const { where, select } = findUnique.mock.calls[0][0];
    expect(where).toEqual({ id: 7, owner_id: 3 });
    expect(Object.keys(select).filter(key => select[key])).toEqual(['allergies', 'active_medications', 'medical_conditions']);
  });

  it('keeps older links with repeated sections readable without adding any other section', async () => {
    const { service, findFirst, findUnique } = fixture();
    findFirst.mockResolvedValue({ ...share, sections: Array(5).fill('critical') });
    const html = await service.view('old-link');
    expect(html?.match(/Test allergy/g)).toHaveLength(1);
    const { select } = findUnique.mock.calls[0][0];
    expect(Object.keys(select).filter(key => select[key])).toEqual(['allergies', 'active_medications', 'medical_conditions']);
  });

  it.each([null, 'identity', [], ['events', 'unknown'], ['critical', 'critical', 'unknown']].map(sections => ({ sections })))('fails closed for malformed stored sections %j', async ({ sections }) => {
    const { service, findFirst, findUnique } = fixture();
    findFirst.mockResolvedValue({ ...share, sections });
    expect(await service.view('fixture')).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });
});
