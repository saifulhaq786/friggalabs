import { Router } from 'express';
import * as incidentController from '../controllers/incidentController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.js';
import {
  appendTimelineSchema,
  createIncidentSchema,
  listIncidentsQuerySchema,
  rejectStatusOnUpdate,
  transitionStatusSchema,
  updateIncidentSchema,
} from '../validators/incidentValidator.js';

const router = Router();

router.get(
  '/',
  validate({ query: listIncidentsQuerySchema }),
  asyncHandler(incidentController.listIncidents)
);

router.get(
  '/:id',
  validate({ params: idParamSchema }),
  asyncHandler(incidentController.getIncidentById)
);

router.post(
  '/',
  validate({ body: createIncidentSchema }),
  asyncHandler(incidentController.createIncident)
);

router.patch(
  '/:id',
  rejectStatusOnUpdate,
  validate({ params: idParamSchema, body: updateIncidentSchema }),
  asyncHandler(incidentController.updateIncident)
);

router.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: transitionStatusSchema }),
  asyncHandler(incidentController.transitionIncidentStatus)
);

router.post(
  '/:id/timeline',
  validate({ params: idParamSchema, body: appendTimelineSchema }),
  asyncHandler(incidentController.appendTimelineEntry)
);

router.get(
  '/:id/export',
  validate({ params: idParamSchema }),
  asyncHandler(incidentController.exportIncidentPostmortem)
);

router.delete(
  '/:id',
  validate({ params: idParamSchema }),
  asyncHandler(incidentController.deleteIncident)
);

export default router;
