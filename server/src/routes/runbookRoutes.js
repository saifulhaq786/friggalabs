import { Router } from 'express';
import * as runbookController from '../controllers/runbookController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.js';
import {
  createRunbookSchema,
  listRunbooksQuerySchema,
  updateRunbookSchema,
} from '../validators/runbookValidator.js';

const router = Router();

router.get(
  '/',
  validate({ query: listRunbooksQuerySchema }),
  asyncHandler(runbookController.listRunbooks)
);

router.get(
  '/:id',
  validate({ params: idParamSchema }),
  asyncHandler(runbookController.getRunbookById)
);

router.post(
  '/',
  validate({ body: createRunbookSchema }),
  asyncHandler(runbookController.createRunbook)
);

router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateRunbookSchema }),
  asyncHandler(runbookController.updateRunbook)
);

router.delete(
  '/:id',
  validate({ params: idParamSchema }),
  asyncHandler(runbookController.deleteRunbook)
);

export default router;
