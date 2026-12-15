/**
 * GymDeck Marketplace — Public Product Image & Signed Private KYC Media Delivery (`/v1/media/marketplace`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { marketplaceMediaService } from '../../../services/marketplace';

const router: Router = Router();

router.get('/public/:assetId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const file = await marketplaceMediaService.readPublicProductImage(req.params.assetId!);
    const etag = file.sha256 ? `"${file.sha256}"` : undefined;
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    if (etag) {
      res.setHeader('ETag', etag);
      if (req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
    }
    res.status(200).send(file.buffer);
  } catch (err) {
    next(err);
  }
});

router.get('/private/:assetId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const exp = String(req.query.exp || '');
    const sig = String(req.query.sig || '');
    const file = await marketplaceMediaService.readPrivateKycDocument(
      req.params.assetId!,
      exp,
      sig
    );
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', `inline; filename="${file.originalName}"`);
    res.status(200).send(file.buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
