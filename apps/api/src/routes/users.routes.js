import { Router } from 'express';
import {
    LinkPlayerAuth,
    GetAllUsers,
    DeleteUser,
    UpdateUserWebRole,
    UnlinkPlayerAuth
} from '../services/UsersServices.js';
import { authorizeAccess, RegisterUser, LoginUser } from '../services/AuthServices.js';

const router = Router();

router.post('/register', RegisterUser);
router.post('/login', LoginUser);
// 'viewer' solo puede gestionar su propia cuenta; el alcance se valida en el servicio.
router.put('/link', authorizeAccess(['admin', 'mod', 'viewer']), LinkPlayerAuth);
router.delete('/unlink', authorizeAccess(['admin', 'mod', 'viewer']), UnlinkPlayerAuth);
router.put('/:id', authorizeAccess(['admin']), UpdateUserWebRole);
router.get('/', authorizeAccess(['admin', 'mod']), GetAllUsers);
router.delete('/:id', authorizeAccess(['admin']), DeleteUser);

export default router;