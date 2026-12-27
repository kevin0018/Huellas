import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/infra/middleware/JwtMiddleware.js';
import { validSections, type HealthShareService, type HealthSummaryOptions } from './app/HealthShareService.js';

function parseDate(value: unknown) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') throw new Error('Invalid period');
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Invalid period');
  return date;
}

export function parseSummaryOptions(body: Record<string, unknown>): HealthSummaryOptions {
  if (!validSections(body?.sections)) throw new Error('Select at least one valid section without duplicates');
  const periodFrom = parseDate(body.periodFrom);
  const periodTo = parseDate(body.periodTo);
  if (periodFrom && periodTo && periodFrom > periodTo) throw new Error('Invalid period');
  return { sections: body.sections, periodFrom, periodTo };
}

function readOptions(req: AuthenticatedRequest, res: Response) {
  try {
    return parseSummaryOptions(req.body);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid summary' });
    return null;
  }
}

export class HealthShareController {
  constructor(private readonly shares: HealthShareService) {}

  async export(req: AuthenticatedRequest, res: Response): Promise<void> {
    const options = readOptions(req, res);
    if (!options) return;
    const petId = Number(req.params.id);
    const html = await this.shares.exportHtml(petId, req.user.userId, options);
    if (!html) { res.status(404).json({ error: 'Pet not found' }); return; }
    res.setHeader('Content-Disposition', `attachment; filename="cartilla-${petId}.html"`);
    res.type('html').send(html);
  }

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    const options = readOptions(req, res);
    if (!options) return;
    const expiresInHours = Number(req.body.expiresInHours ?? 24);
    if (!Number.isInteger(expiresInHours) || expiresInHours < 1 || expiresInHours > 168) {
      res.status(400).json({ error: 'Expiry must be between 1 and 168 hours' });
      return;
    }
    res.status(201).json(await this.shares.create(Number(req.params.id), req.user.userId, options, expiresInHours));
  }

  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.json(await this.shares.list(Number(req.params.id), req.user.userId));
  }

  async revoke(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!await this.shares.revoke(Number(req.params.id), req.user.userId)) { res.status(404).json({ error: 'Share not found' }); return; }
    res.status(204).send();
  }

  async publicView(token: string, res: Response): Promise<void> {
    const html = await this.shares.view(token);
    if (!html) { res.status(404).type('text').send('Este enlace no existe, ha caducado o fue revocado.'); return; }
    res.type('html').send(html);
  }
}
