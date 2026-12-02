/**
 * GymDeck Central — Isolated Versioned Telemetry Ingestion Routes (`/v1/central/telemetry/v1`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { getCentralConfig } from '../../../../shared/central-config';
import { constantTimeCompare } from '../../../../shared/security/crypto';
import { validateBody } from '../../../../shared/validation/validateRequest';
import { centralTelemetryRateLimiter } from '../../../../shared/central-security';
import { ingestCentralTelemetryEvent } from '../../../../services/central';

const router: Router = Router();

const TelemetryEventSchema = z.object({
  eventId: z.string().min(8).max(128),
  installationId: z.string().min(8).max(128),
  applicationKey: z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']),
  distributionChannel: z.enum(['MICROSOFT_STORE', 'GOOGLE_PLAY', 'DIRECT_MSI', 'APK_SIDELOAD']),
  releaseTrack: z.enum(['DEV', 'INTERNAL', 'CLOSED_TEST', 'PRODUCTION']),
  platform: z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']),
  appVersion: z.string().min(1).max(40),
  buildNumber: z.coerce.number().int().min(1).optional(),
  eventType: z.enum(['INSTALL_REGISTER', 'HEARTBEAT', 'VERSION_UPDATE', 'SYNC_STATUS']),
  deviceFingerprintHash: z.string().min(16).max(128).optional(),
  osVersion: z.string().max(80).optional(),
  deviceModel: z.string().max(120).optional(),
  architecture: z.string().max(40).optional(),
  externalGymId: z.string().max(128).optional(),
  syncStatus: z.string().max(40).optional(),
  occurredAt: z.string().datetime(),
  payload: z.record(z.unknown()).optional(),
});

router.post(
  '/v1/events',
  centralTelemetryRateLimiter,
  (req: Request, _res: Response, next: NextFunction) => {
    const cfg = getCentralConfig();
    if (cfg.telemetryIngestKey) {
      const provided = req.get('x-central-telemetry-key') || '';
      if (!constantTimeCompare(provided, cfg.telemetryIngestKey)) {
        next(AppError.unauthorized('Invalid Central telemetry ingest key'));
        return;
      }
    }
    next();
  },
  validateBody(TelemetryEventSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await ingestCentralTelemetryEvent(req.body);
      res.status(result.deduplicated ? 200 : 202).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
