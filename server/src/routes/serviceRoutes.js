import { Router } from 'express';
import * as serviceController from '../controllers/serviceController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.js';
import {
  createServiceSchema,
  deleteServiceQuerySchema,
  listServicesQuerySchema,
  updateServiceSchema,
} from '../validators/serviceValidator.js';

const router = Router();

router.get(
  '/',
  validate({ query: listServicesQuerySchema }),
  asyncHandler(serviceController.listServices)
);

router.get(
  '/:id',
  validate({ params: idParamSchema }),
  asyncHandler(serviceController.getServiceById)
);

router.post(
  '/',
  validate({ body: createServiceSchema }),
  asyncHandler(serviceController.createService)
);

router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateServiceSchema }),
  asyncHandler(serviceController.updateService)
);

router.delete(
  '/:id',
  validate({ params: idParamSchema, query: deleteServiceQuerySchema }),
  asyncHandler(serviceController.deleteService)
);

export default router;
