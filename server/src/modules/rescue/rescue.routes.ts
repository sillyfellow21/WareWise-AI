import { Router } from 'express';
import { verifyToken } from '../../middleware/verifyToken.js';
import { createLot, getImpact, getRadar, recordAction, setDemand } from './rescue.controller.js';

export const rescueRouter = Router();

rescueRouter.use(verifyToken);
rescueRouter.get('/radar', getRadar);
rescueRouter.get('/impact', getImpact);
rescueRouter.post('/lots', createLot);
rescueRouter.post('/lots/:lotId/actions', recordAction);
rescueRouter.patch('/products/:productId/demand', setDemand);
