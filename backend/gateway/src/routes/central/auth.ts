/**
 * GymDeck Central — Internal Admin Auth & MFA Routes (`/v1/central/auth`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../../shared/validation/validateRequest';
import {
  centralAdminApiRateLimiter,
  centralLoginRateLimiter,
  centralMfaRateLimiter,
  centralRefreshRateLimiter,
} from '../../../../shared/central-security';
import {
  disableCentralMfa,
  enableCentralMfa,
  initiateCentralMfaSetup,
  loginCentralAdmin,
  logoutCentralSession,
  refreshCentralSession,
  verifyMfaChallengeAndIssueSession,
} from '../../../../services/central';
import {
  extractRequestMeta,
  requireCentralAuth,
  requireCentralCsrf,
  requireCentralMfa,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const VerifyMfaSchema = z
  .object({
    mfaChallengeToken: z.string().min(16),
    totpCode: z.string().regex(/^\d{6}$/).optional(),
    recoveryCode: z.string().min(8).max(32).optional(),
  })
  .refine((v) => Boolean(v.totpCode || v.recoveryCode), {
    message: 'Either totpCode or recoveryCode is required',
  });

const RefreshSchema = z.object({
  refreshToken: z.string().min(20),
});

const EnableMfaSchema = z.object({
  totpCode: z.string().regex(/^\d{6}$/),
});

const DisableMfaSchema = z
  .object({
    currentPassword: z.string().min(1),
    totpCode: z.string().regex(/^\d{6}$/).optional(),
    recoveryCode: z.string().min(8).max(32).optional(),
  })
  .refine((v) => Boolean(v.totpCode || v.recoveryCode), {
    message: 'Either totpCode or recoveryCode is required',
  });

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.post(
  '/login',
  centralLoginRateLimiter,
  validateBody(LoginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await loginCentralAdmin(req.body, extractRequestMeta(req));
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/mfa/verify',
  centralMfaRateLimiter,
  validateBody(VerifyMfaSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await verifyMfaChallengeAndIssueSession(req.body, extractRequestMeta(req));
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/refresh',
  centralRefreshRateLimiter,
  validateBody(RefreshSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await refreshCentralSession(req.body.refreshToken, extractRequestMeta(req));
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/logout',
  centralAdminApiRateLimiter,
  requireCentralAuth,
  requireCentralCsrf,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ctx = req.centralAdmin!;
      await logoutCentralSession(
        {
          sessionId: ctx.sessionId,
          adminUserId: ctx.adminUserId,
          email: ctx.email,
          roleKey: ctx.roleKey,
        },
        extractRequestMeta(req)
      );
      res.status(200).json({ success: true, data: { loggedOut: true } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/me',
  centralAdminApiRateLimiter,
  requireCentralAuth,
  (req: Request, res: Response) => {
    const ctx = req.centralAdmin!;
    res.status(200).json({
      success: true,
      data: {
        adminUserId: ctx.adminUserId,
        email: ctx.email,
        fullName: ctx.fullName,
        roleKey: ctx.roleKey,
        mfaEnabled: ctx.mfaEnabled,
        mfaVerified: ctx.mfaVerified,
        sessionId: ctx.sessionId,
        permissions: ctx.permissions,
      },
    });
  }
);

router.post(
  '/mfa/setup',
  centralAdminApiRateLimiter,
  requireCentralAuth,
  requireCentralCsrf,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await initiateCentralMfaSetup(
        req.centralAdmin!.adminUserId,
        extractRequestMeta(req)
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/mfa/enable',
  centralMfaRateLimiter,
  requireCentralAuth,
  requireCentralCsrf,
  validateBody(EnableMfaSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await enableCentralMfa(
        {
          adminUserId: req.centralAdmin!.adminUserId,
          totpCode: req.body.totpCode,
          sessionId: req.centralAdmin!.sessionId,
        },
        extractRequestMeta(req)
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/mfa/disable',
  centralMfaRateLimiter,
  requireCentralAuth,
  requireCentralMfa,
  requireCentralCsrf,
  validateBody(DisableMfaSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await disableCentralMfa(
        {
          adminUserId: req.centralAdmin!.adminUserId,
          currentPassword: req.body.currentPassword,
          totpCode: req.body.totpCode,
          recoveryCode: req.body.recoveryCode,
        },
        extractRequestMeta(req)
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
