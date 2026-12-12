import { Router } from 'express';
import centralRouter from './central';
import healthRouter from './health';
import authRouter from './auth';
import ownerAuthRouter from './ownerAuth';
import memberRouter from './member';
import ownerRouter from './owner';
import syncRouter from './sync';
import webhookRouter from './webhooks';
import courierWebhookRouter from './webhooksCourier';
import mediaMarketplaceRouter from './mediaMarketplace';
import paymentConfigRouter from './paymentConfig';
import cctvRouter from './cctv';
import emailRouter from './email';

const router: Router = Router();

// Infrastructure & Health routes
router.use('/', healthRouter);

// Payment Configuration & Onboarding API (/v1/payments)
router.use('/v1/payments', paymentConfigRouter);

// Security & CCTV API (/v1/cctv)
router.use('/v1/cctv', cctvRouter);

// Email Communication API (/v1/owner/email)
router.use('/v1/owner/email', emailRouter);

// Authentication API (/v1/auth)
router.use('/v1/auth/owner', ownerAuthRouter);
router.use('/v1/auth', authRouter);

// Domain APIs
router.use('/v1/member', memberRouter);
router.use('/v1/owner', ownerRouter);

// Desktop & Mobile Synchronization API (/v1/sync)
router.use('/v1/sync', syncRouter);

// Provider Webhooks API (/v1/webhooks)
router.use('/v1/webhooks/courier', courierWebhookRouter);
router.use('/v1/webhooks', webhookRouter);

// Marketplace Media Delivery (/v1/media/marketplace)
router.use('/v1/media/marketplace', mediaMarketplaceRouter);

// GymDeck Central Internal Control Plane API (/v1/central)
router.use('/v1/central', centralRouter);

export default router;
