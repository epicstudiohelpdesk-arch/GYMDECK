/**
 * GymDeck Cloud Backend - OpenWA provider webhooks.
 *
 * OpenWA posts every session event to /v1/webhooks/openwa and signs the exact
 * raw body with HMAC-SHA256. No Meta callback or hub handshake remains.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { openwaWebhookProcessor } from '../../../services/whatsapp/openwaWebhookProcessor';
import { resourceRateLimiter } from '../../../shared/security/rateLimiter';
import { verifyPostalWebhookSignature } from '../../../services/email/postalWebhookAuth';
import { postalWebhookService } from '../../../services/email/webhookService';
import { verifyBrevoWebhookAuth, brevoWebhookService } from '../../../services/email/brevoWebhookService';
import { youpiGatewayService } from '../../../services/payments/youpiGatewayService';
import { AppError } from '../../../shared/errors';

const router: Router = Router();

/**
 * OpenWA gateway callback (POST).
 *
 * OpenWA signs every delivery with X-OpenWA-Signature: sha256=<hex> over the
 * exact body. The tenant is resolved from the session id stored on the gym's
 * account row; no caller-supplied gym id is trusted.
 */
router.post(
  '/openwa',
  resourceRateLimiter.webhookIngress,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const signature = req.headers['x-openwa-signature'] as string | undefined;
      const rawBody = (req as any).rawBody as Buffer | undefined;
      const result = await openwaWebhookProcessor.handle(rawBody, signature, req.body);
      res.status(200).json({ status: 'ok', ...result });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Postal delivery engine webhook callback (POST).
 *
 * Canonical endpoint: POST /v1/webhooks/postal
 * Authenticated cryptographically via RSA-SHA256 signature against Postal's public key.
 */
router.post(
  '/postal',
  resourceRateLimiter.webhookIngress,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawBody = (req as any).rawBody || JSON.stringify(req.body);
      const authResult = verifyPostalWebhookSignature(rawBody, req.headers);

      if (!authResult.valid) {
        throw AppError.unauthorized(`Postal webhook verification failed: ${authResult.reason || 'Invalid signature'}`);
      }

      await postalWebhookService.handleWebhook(req.body);
      res.status(200).json({ status: 'ok', verifiedVia: authResult.algorithm });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Brevo delivery engine webhook callback (POST).
 *
 * Canonical endpoint: POST /v1/webhooks/brevo
 * Authenticated via secret token comparison against BREVO_WEBHOOK_SECRET.
 */
router.post(
  '/brevo',
  resourceRateLimiter.webhookIngress,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authResult = verifyBrevoWebhookAuth(req);
      if (!authResult.valid) {
        throw AppError.unauthorized(`Brevo webhook verification failed: ${authResult.reason || 'Invalid secret token'}`);
      }

      await brevoWebhookService.handleWebhook(req.body);
      res.status(200).json({ status: 'ok' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * YouPI-PG payment webhook callback (POST).
 *
 * Canonical endpoint: POST /v1/webhooks/youpi
 * Authenticated via `x-gateway-signature: sha256=<hex>` over exact rawBody.
 */
router.post(
  '/youpi',
  resourceRateLimiter.webhookIngress,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawBody = (req as any).rawBody || JSON.stringify(req.body || {});
      const signature = req.headers['x-gateway-signature'] as string | undefined;
      const result = await youpiGatewayService.handleWebhook({
        rawBody,
        signatureHeader: signature,
        payload: req.body || {},
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
