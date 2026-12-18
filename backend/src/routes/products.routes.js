import { Router } from 'express';
import express from 'express';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { PRODUCT_IMAGE_MIME_TYPES } from '../utils/productImages.js';
import {
  list,
  gallery,
  uploadImage,
  create,
  update,
  remove,
  removePermanently,
  adjustStock,
  createProductSchema,
  updateProductSchema,
  stockAdjustSchema,
  archiveProductSchema,
  restore,
} from '../controllers/products.controller.js';

const router = Router();

router.use(verifyToken);

// Both roles: generated product photos for the dashboard galleries.
router.get('/gallery', gallery);

// Everything below changes or exposes the owner's catalogue.
router.use(requireRole('store_owner'));

router.get('/', list);
// Raw image body (not multipart): the client sends the file bytes with the
// image's Content-Type. Stored under /media/products/uploads and served
// publicly. 5 MB cap keeps a single request from exhausting memory/disk.
router.post(
  '/image',
  express.raw({ type: PRODUCT_IMAGE_MIME_TYPES, limit: '5mb' }),
  uploadImage
);
router.post('/', validate(createProductSchema), create);
router.put('/:id', validate(updateProductSchema), update);
router.delete('/:id', validate(archiveProductSchema), remove);
router.delete('/:id/permanent', removePermanently);
router.post('/:id/restore', restore);
router.patch('/:id/stock', validate(stockAdjustSchema), adjustStock);

export default router;
