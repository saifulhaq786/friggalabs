import { Router } from 'express';
import analyticsRoutes from './analyticsRoutes.js';
import healthRoutes from './healthRoutes.js';
import incidentRoutes from './incidentRoutes.js';
import runbookRoutes from './runbookRoutes.js';
import serviceRoutes from './serviceRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/services', serviceRoutes);
router.use('/runbooks', runbookRoutes);
router.use('/incidents', incidentRoutes);
router.use('/analytics', analyticsRoutes);

export default router;
