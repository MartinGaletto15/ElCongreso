import { Router } from 'express';
import {
    CreateBan,
    GetBans,
    DeleteBan
} from '../services/BansServices.js';

import { authorizeAccess } from '../services/AuthServices.js';

const router = Router();

router.post('/', authorizeAccess(), CreateBan);
router.get('/', authorizeAccess(['admin', 'mod']), GetBans);
router.delete('/:auth', authorizeAccess(['admin']), DeleteBan);

export default router;