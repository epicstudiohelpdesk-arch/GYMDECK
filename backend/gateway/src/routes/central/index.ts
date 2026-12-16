/**
 * GymDeck Central — Isolated Root Router (`/v1/central/*`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { AppError } from '../../../../shared/errors';
import { getCentralConfig } from '../../../../shared/central-config';
import authRoutes from './auth';
import adminRoutes from './admin';
import applicationRoutes from './applications';
import telemetryRoutes from './telemetry';
import promotionRoutes from './promotions';
import overviewRoutes from './overview';
import installationRoutes from './installations';
import deviceRoutes from './devices';
import ownerRoutes from './owners';
import gymRoutes from './gyms';
import consentRoutes from './consents';
import campaignRoutes from './campaigns';
import distributionRoutes from './distributions';
import contentRoutes from './content';
import engineeringRoutes from './engineering';
import companyRoutes from './company';
import marketplaceRoutes from './marketplace';
import logisticsRoutes from './logistics';
import youpiRoutes from './youpi';

const router: Router = Router();

// Enforce Central-specific CORS origin policy independently from global tenant CORS
router.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin) {
    const cfg = getCentralConfig();
    if (!cfg.corsOrigins.includes(origin) || cfg.corsOrigins.includes('*')) {
      res.setHeader('Vary', 'Origin');
      next(AppError.forbidden('Origin not allowed by GymDeck Central CORS policy'));
      return;
    }

    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, X-Central-CSRF-Token, X-Central-Telemetry-Key, X-Request-ID'
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
});

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/applications', applicationRoutes);
router.use('/telemetry', telemetryRoutes);
router.use('/promotions', promotionRoutes);
router.use('/overview', overviewRoutes);
router.use('/installations', installationRoutes);
router.use('/devices', deviceRoutes);
router.use('/owners', ownerRoutes);
router.use('/gyms', gymRoutes);
router.use('/consents', consentRoutes);
router.use('/campaigns', campaignRoutes);
router.use('/distributions', distributionRoutes);
router.use('/content', contentRoutes);
router.use('/engineering', engineeringRoutes);
router.use('/company', companyRoutes);
router.use('/marketplace', marketplaceRoutes);
router.use('/logistics', logisticsRoutes);
router.use('/youpi', youpiRoutes);

export default router;
