/**
 * GymDeck Payments — YouPI-PG Checkout Session & Status Routes (`/v1/payments/youpi`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../shared/errors';
import { validateBody } from '../../../shared/validation';
import { requireAuth } from '../middleware/authMiddleware';
import { youpiGatewayService } from '../../../services/payments/youpiGatewayService';

const router: Router = Router();
router.use(requireAuth);

router.post(
  '/sessions',
  validateBody(
    z.object({
      targetType: z.enum(['INVOICE', 'MARKETPLACE_PAYMENT']),
      targetId: z.string().uuid(),
      method: z.enum(['UPI', 'MANUAL_UPI', 'COD', 'CASH_COUNTER', 'CARD_COUNTER']).optional(),
      returnUrl: z.string().url().optional(),
      idempotencyKey: z.string().max(160).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const gymId = req.user?.gymId;
      if (!gymId) throw AppError.forbidden('Tenant gym context missing from token.');
      const data = await youpiGatewayService.createSessionForTarget({
        gymId,
        ...req.body,
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/sessions/:youpiPaymentId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await youpiGatewayService.syncSessionStatus(req.params.youpiPaymentId!);
      if (req.user?.gymId && session.gymId !== req.user.gymId) {
        throw AppError.forbidden('Access denied for this payment session.');
      }
      res.status(200).json({ success: true, data: { session } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
