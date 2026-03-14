import { Router } from 'express';
import {
    CreateSuggestion,
    UpdateSuggestionStatus,
    GetAllSuggestions
} from '../services/SuggestionServices.js';

import { authorizeAccess } from '../services/AuthServices.js';

const router = Router();

router.post('/', authorizeAccess(), CreateSuggestion);
router.get('/', GetAllSuggestions);
router.put('/:id', authorizeAccess(), UpdateSuggestionStatus);

export default router;