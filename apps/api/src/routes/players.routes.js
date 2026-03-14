import { Router } from 'express';
import {
    CreatePlayer,
    GetPlayer,
    UpdatePlayer,
    DeletePlayer,
    GetAllPlayers
} from '../services/PlayersService.js';
import { authorizeAccess } from '../services/AuthServices.js';

const router = Router();

router.post('/', authorizeAccess(), CreatePlayer);
router.get('/', GetAllPlayers);
router.get('/:auth', GetPlayer);
router.put('/:auth', authorizeAccess(), UpdatePlayer);

router.delete('/:auth', authorizeAccess(['admin']), DeletePlayer);

export default router;