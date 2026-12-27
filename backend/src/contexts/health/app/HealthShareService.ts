import { createHash, randomBytes } from 'crypto';
import type { PrismaClient } from '@prisma/client';

const summarySections = ['identity', 'critical', 'vaccinations', 'events'] as const;
type SummarySection = typeof summarySections[number];

export function validSections(value: unknown): value is SummarySection[] {
  return Array.isArray(value) && value.length > 0 && value.length <= summarySections.length
    && value.every(section => summarySections.includes(section)) && new Set(value).size === value.length;
}

export interface HealthSummaryOptions {
  sections: SummarySection[];
  periodFrom: Date | null;
  periodTo: Date | null;
}

const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]!);
const date = (value: Date) => value.toLocaleDateString('es-ES', { timeZone: 'UTC' });

export class HealthShareService {
  constructor(private readonly database: PrismaClient) {}

  async exportHtml(petId: number, ownerId: number, { sections, periodFrom, periodTo }: HealthSummaryOptions): Promise<string | null> {
    const identity = sections.includes('identity');
    const critical = sections.includes('critical');
    const vaccinations = sections.includes('vaccinations');
    const events = sections.includes('events');
    const pet = await this.database.pet.findUnique({
      where: { id: petId, owner_id: ownerId },
      select: {
        name: identity, type: identity, birth_date: identity, microchip_code: identity,
        allergies: critical, active_medications: critical, medical_conditions: critical,
        health_events: (vaccinations || events) && {
          where: {
            occurred_at: { gte: periodFrom ?? undefined, lte: periodTo ?? undefined },
            type: vaccinations && events ? undefined : vaccinations ? 'VACCINATION' : { not: 'VACCINATION' },
          },
          select: { type: true, title: true, occurred_at: true, provider: true, verified_by: true, dose: true, result: true, notes: true },
          orderBy: { occurred_at: 'desc' },
        },
      },
    });
    if (!pet) return null;

    const rows = (vaccinesOnly: boolean) => pet.health_events
      .filter(event => (event.type === 'VACCINATION') === vaccinesOnly)
      .map(event => `<article><h3>${escapeHtml(event.title)}</h3>
        <p>${date(event.occurred_at)} · ${escapeHtml(event.provider || 'Dato del propietario')} · ${event.verified_by ? 'Verificado' : 'Sin verificar'}</p>
        ${event.dose ? `<p><b>Dosis:</b> ${escapeHtml(event.dose)}</p>` : ''}
        ${event.result ? `<p><b>Resultado:</b> ${escapeHtml(event.result)}</p>` : ''}
        ${event.notes ? `<p>${escapeHtml(event.notes)}</p>` : ''}</article>`).join('')
      || '<p>Sin registros en el periodo seleccionado.</p>';
    const period = [
      periodFrom && `desde el ${date(periodFrom)}`,
      periodTo && `hasta el ${date(periodTo)}`,
    ].filter(Boolean).join(' ');
    const heading = identity ? `Resumen sanitario · ${escapeHtml(pet.name)}` : 'Resumen sanitario';
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
      <title>${heading}</title>
      <style>body{font:16px system-ui;max-width:850px;margin:40px auto;padding:0 24px;color:#30222e;overflow-wrap:anywhere}header{border-bottom:3px solid #51344d}section{margin:28px 0}article{border-left:4px solid #baa9cb;padding:4px 16px;margin:16px 0}h1,h2{color:#51344d}.notice{background:#fff3cd;padding:16px;border-radius:8px}dl{display:grid;grid-template-columns:max-content 1fr;gap:8px 18px}dd{margin:0}</style></head>
      <body><header><h1>${heading}</h1><p>Generado el ${date(new Date())}.</p>
        ${vaccinations || events ? `<p>Periodo de vacunas y eventos: ${period || 'sin límite de fechas'} (UTC).</p>` : ''}</header>
      ${identity ? `<section><h2>Identidad</h2><dl><dt>Especie</dt><dd>${escapeHtml(pet.type)}</dd>
        <dt>Nacimiento</dt><dd>${date(pet.birth_date)}</dd><dt>Microchip</dt><dd>${escapeHtml(pet.microchip_code || 'No registrado')}</dd></dl></section>` : ''}
      ${critical ? `<section><h2>Información crítica</h2><p><b>Alergias:</b> ${escapeHtml(pet.allergies || 'Ninguna registrada')}</p>
        <p><b>Medicación activa:</b> ${escapeHtml(pet.active_medications || 'Ninguna registrada')}</p>
        <p><b>Condiciones:</b> ${escapeHtml(pet.medical_conditions || 'Ninguna registrada')}</p></section>` : ''}
      ${vaccinations ? `<section><h2>Vacunas</h2>${rows(true)}</section>` : ''}
      ${events ? `<section><h2>Eventos recientes</h2>${rows(false)}</section>` : ''}
      <p class="notice"><b>Aviso:</b> resumen informativo generado por Huellas. Incluye datos introducidos por el propietario y no sustituye una historia clínica ni el criterio veterinario.</p></body></html>`;
  }

  async create(petId: number, ownerId: number, options: HealthSummaryOptions, expiresInHours: number) {
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const share = await this.database.healthShare.create({
      data: {
        pet: { connect: { id: petId, owner_id: ownerId } },
        creator: { connect: { id: ownerId } },
        token_hash: tokenHash,
        sections: options.sections,
        period_from: options.periodFrom,
        period_to: options.periodTo,
        expires_at: new Date(Date.now() + expiresInHours * 3600000),
      },
      select: { id: true, expires_at: true },
    });
    return { id: share.id, token, expiresAt: share.expires_at };
  }

  async list(petId: number, ownerId: number) {
    const shares = await this.database.healthShare.findMany({
      where: { pet_id: petId, created_by: ownerId, pet: { owner_id: ownerId } },
      select: { id: true, expires_at: true, revoked_at: true, created_at: true },
      orderBy: { created_at: 'desc' },
    });
    return shares.map((share) => ({ id: share.id, expiresAt: share.expires_at, revokedAt: share.revoked_at, createdAt: share.created_at }));
  }

  async revoke(id: number, ownerId: number): Promise<boolean> {
    const { count } = await this.database.healthShare.updateMany({
      where: { id, created_by: ownerId, pet: { owner_id: ownerId } },
      data: { revoked_at: new Date() },
    });
    return count > 0;
  }

  async view(token: string): Promise<string | null> {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const share = await this.database.healthShare.findFirst({
      where: { token_hash: tokenHash, revoked_at: null, expires_at: { gt: new Date() } },
      select: { pet_id: true, created_by: true, sections: true, period_from: true, period_to: true },
    });
    if (!share || !Array.isArray(share.sections)) return null;
    // Older clients could save repeated choices. Only normalize stored selections.
    const sections = [...new Set(share.sections)];
    if (!validSections(sections)) return null;
    return this.exportHtml(share.pet_id, share.created_by, {
      sections,
      periodFrom: share.period_from,
      periodTo: share.period_to,
    });
  }
}
