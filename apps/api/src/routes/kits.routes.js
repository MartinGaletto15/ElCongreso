import { Router } from 'express';
import {
    CreateKit,
    GetKit,
    UpdateKit,
    DeleteKit,
    GetAllKits
} from '../services/KitsServices.js';

import { authorizeAccess } from '../services/AuthServices.js';

const router = Router();

router.post('/', authorizeAccess(['admin']), CreateKit);

router.get('/', GetAllKits);

router.get('/:id', GetKit);

router.put('/:id', authorizeAccess(['admin']), UpdateKit);

router.delete('/:id', authorizeAccess(['admin']), DeleteKit);

export default router;