import { Router } from 'express';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  list,
  gallery,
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
router.post('/', validate(createProductSchema), create);
router.put('/:id', validate(updateProductSchema), update);
router.delete('/:id', validate(archiveProductSchema), remove);
router.delete('/:id/permanent', removePermanently);
router.post('/:id/restore', restore);
router.patch('/:id/stock', validate(stockAdjustSchema), adjustStock);

export default router;
