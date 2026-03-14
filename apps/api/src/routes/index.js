import { Router } from 'express';
import playerRoutes from './players.routes.js';
import banRoutes from './bans.routes.js';
import kitRoutes from './kits.routes.js';
import userRoutes from './users.routes.js';
import suggestionRoutes from './suggestions.routes.js';

const router = Router();

router.use('/players', playerRoutes);
router.use('/bans', banRoutes);
router.use('/kits', kitRoutes);
router.use('/users', userRoutes);
router.use('/suggestions', suggestionRoutes);

export default router;