import { Router, type RequestHandler } from 'express';
import { JwtMiddleware, type AuthenticatedRequest } from '../contexts/auth/infra/middleware/JwtMiddleware.js';
import type { HealthModule } from '../contexts/health/index.js';
import { Capability } from '../contexts/auth/domain/AccessControl.js';

export const noStoreSummary: RequestHandler = (_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
};

export function createHealthShareRoutes({ shares }: HealthModule): Router {
  const router = Router();
  router.use(noStoreSummary, JwtMiddleware.requireCapability(Capability.MANAGE_HEALTH));
  router.delete('/:id', (req, res, next) => shares.revoke(req as AuthenticatedRequest, res).catch(next));
  return router;
}

export function createPublicHealthShareRoutes({ shares }: HealthModule): Router {
  const router = Router();
  router.use(noStoreSummary);
  router.get('/:token', (req, res, next) => shares.publicView(req.params.token, res).catch(next));
  return router;
}
