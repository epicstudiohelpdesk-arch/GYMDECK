/**
 * GymDeck Marketplace — Member Shop Routes (`/v1/member/shop`)
 */

import { Router, Request } from 'express';
import { z } from 'zod';
import { AppError } from '../../../shared/errors';
import { validateBody } from '../../../shared/validation';
import {
  marketplaceFulfilmentService,
  marketplaceOrderService,
  marketplaceShopService,
  recordSponsoredAdEvent,
} from '../../../services/marketplace';

const router: Router = Router();

function memberCtx(req: Request) {
  const gymId = req.user?.gymId;
  const memberId = req.user?.memberId;
  if (!gymId || !memberId) {
    throw AppError.forbidden('Member account context missing from token.');
  }
  return { gymId, memberId };
}

const VALID_SORTS = new Set(['RELEVANCE', 'PRICE_ASC', 'PRICE_DESC', 'RATING', 'DISCOUNT']);

router.get('/suggestions', async (req, res, next) => {
  try {
    const { gymId } = memberCtx(req);
    const rawLimit = req.query.limit ? Number(req.query.limit) : undefined;
    const data = await marketplaceShopService.getSearchSuggestions(
      gymId,
      typeof req.query.q === 'string' ? req.query.q : '',
      req.query.scope === 'OWN_GYM' ? 'OWN_GYM' : 'ALL',
      Number.isFinite(rawLimit) ? rawLimit : undefined
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const { gymId, memberId } = memberCtx(req);
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort.toUpperCase() : undefined;
    const data = await marketplaceShopService.listStorefrontProducts(gymId, memberId, {
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      scope: req.query.scope === 'OWN_GYM' ? 'OWN_GYM' : 'ALL',
      sort: rawSort && VALID_SORTS.has(rawSort) ? (rawSort as any) : 'RELEVANCE',
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/products/:productId', async (req, res, next) => {
  try {
    const { gymId } = memberCtx(req);
    const product = await marketplaceShopService.getProductDetail(gymId, req.params.productId!);
    res.status(200).json({ success: true, data: { product } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/ads/:campaignId/event',
  validateBody(z.object({ eventType: z.enum(['IMPRESSION', 'CLICK', 'CONVERSION']) })),
  async (req, res, next) => {
    try {
      memberCtx(req);
      const data = await recordSponsoredAdEvent({
        campaignId: req.params.campaignId!,
        eventType: req.body.eventType,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/cart', async (req, res, next) => {
  try {
    const { gymId, memberId } = memberCtx(req);
    const cart = await marketplaceShopService.getCart(gymId, memberId);
    res.status(200).json({ success: true, data: { cart } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/cart/items',
  validateBody(z.object({ variantId: z.string().uuid(), qty: z.number().int().min(1).max(20) })),
  async (req, res, next) => {
    try {
      const { gymId, memberId } = memberCtx(req);
      const cart = await marketplaceShopService.addToCart(
        gymId,
        memberId,
        req.body.variantId,
        req.body.qty
      );
      res.status(201).json({ success: true, data: { cart } });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/cart/items/:itemId',
  validateBody(z.object({ qty: z.number().int().min(0).max(20) })),
  async (req, res, next) => {
    try {
      const { gymId, memberId } = memberCtx(req);
      const cart = await marketplaceShopService.updateCartItem(
        gymId,
        memberId,
        req.params.itemId!,
        req.body.qty
      );
      res.status(200).json({ success: true, data: { cart } });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/cart/items/:itemId', async (req, res, next) => {
  try {
    const { gymId, memberId } = memberCtx(req);
    const cart = await marketplaceShopService.removeCartItem(
      gymId,
      memberId,
      req.params.itemId!
    );
    res.status(200).json({ success: true, data: { cart } });
  } catch (err) {
    next(err);
  }
});

const DirectCheckoutItemSchema = z.object({
  variantId: z.string().uuid(),
  qty: z.number().int().min(1).max(20),
});

router.post(
  '/checkout/preview',
  validateBody(
    z.object({
      redeemCoins: z.number().int().min(0).optional(),
      fulfilmentMode: z
        .enum(['GYM_PICKUP', 'SELLER_SELF_DELIVERY', 'PLATFORM_COURIER'])
        .optional(),
      directItems: z.array(DirectCheckoutItemSchema).min(1).max(20).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const { gymId, memberId } = memberCtx(req);
      const preview = await marketplaceShopService.previewCheckout(gymId, memberId, req.body);
      res.status(200).json({ success: true, data: preview });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/checkout',
  validateBody(
    z.object({
      fulfilmentMode: z.enum(['GYM_PICKUP', 'SELLER_SELF_DELIVERY', 'PLATFORM_COURIER']),
      paymentMethod: z.enum([
        'PAY_AT_COUNTER',
        'COMPANY_UPI',
        'COMPANY_BANK_TRANSFER',
        'YOUPI_UPI',
        'COD',
      ]),
      redeemCoins: z.number().int().min(0).optional(),
      directItems: z.array(DirectCheckoutItemSchema).min(1).max(20).optional(),
      shippingAddress: z
        .object({
          fullName: z.string().min(2).max(120).optional(),
          phone: z.string().min(6).max(24).optional(),
          line1: z.string().min(2).max(255),
          line2: z.string().max(255).optional(),
          city: z.string().max(100).optional(),
          state: z.string().max(100).optional(),
          pincode: z.string().min(4).max(12),
          landmark: z.string().max(200).optional(),
        })
        .optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const { gymId, memberId } = memberCtx(req);
      const result = await marketplaceOrderService.placeOrderCheckout(gymId, memberId, req.body);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/payments/:paymentId/utr',
  validateBody(
    z.object({
      utrReference: z.string().min(6).max(40),
      proofImageUrl: z.string().max(2048).optional(),
      payerName: z.string().max(150).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const { gymId, memberId } = memberCtx(req);
      const data = await marketplaceOrderService.submitPaymentUtr(
        gymId,
        memberId,
        req.params.paymentId!,
        req.body
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/orders', async (req, res, next) => {
  try {
    const { gymId, memberId } = memberCtx(req);
    const orders = await marketplaceOrderService.listMemberOrders(gymId, memberId);
    res.status(200).json({ success: true, data: { orders } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/orders/:orderId/cancel',
  validateBody(z.object({ reason: z.string().max(500).optional() })),
  async (req, res, next) => {
    try {
      const { gymId, memberId } = memberCtx(req);
      const result = await marketplaceOrderService.cancelOrderByMember(
        gymId,
        memberId,
        req.params.orderId!,
        req.body.reason
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/orders/:orderId/return',
  validateBody(
    z.object({
      reasonCode: z.string().min(2).max(64),
      description: z.string().max(2000).optional(),
      evidenceUrls: z.array(z.string()).max(6).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const { gymId, memberId } = memberCtx(req);
      const ret = await marketplaceFulfilmentService.requestReturn(
        gymId,
        memberId,
        req.params.orderId!,
        req.body
      );
      res.status(201).json({ success: true, data: { returnRequest: ret } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/orders/:orderId/dispute',
  validateBody(
    z.object({
      subject: z.string().min(3).max(200),
      description: z.string().min(5).max(3000),
    })
  ),
  async (req, res, next) => {
    try {
      const { memberId } = memberCtx(req);
      const dispute = await marketplaceFulfilmentService.createDispute({
        orderId: req.params.orderId!,
        actorType: 'MEMBER',
        actorId: memberId,
        ...req.body,
      });
      res.status(201).json({ success: true, data: { dispute } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reviews',
  validateBody(
    z.object({
      orderId: z.string().uuid(),
      productId: z.string().uuid(),
      rating: z.number().int().min(1).max(5),
      title: z.string().max(120).optional(),
      comment: z.string().max(2000).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const { gymId, memberId } = memberCtx(req);
      const review = await marketplaceFulfilmentService.submitReview(gymId, memberId, req.body);
      res.status(201).json({ success: true, data: { review } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
