import { Router } from 'express';
import {
    CreateBan,
    GetBans,
    GetBanByAuth,
    AddWarnByAuth,
    DeleteBan
} from '../services/BansServices.js';

import { authorizeAccess } from '../services/AuthServices.js';

const router = Router();

router.post('/', authorizeAccess(), CreateBan);
router.get('/', GetBans);
router.post('/warn/:auth', authorizeAccess(), AddWarnByAuth);
router.get('/:auth', GetBanByAuth);
router.delete('/:auth', authorizeAccess(['admin']), DeleteBan);

export default router;