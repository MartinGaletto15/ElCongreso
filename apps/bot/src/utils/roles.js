/**
 * RANGOS DE PERMISOS:
 * 0: Player | 1: Mod | 2: Admin | 3: Owner (Developer)
 */
export const ROLE_LEVELS = { 'player': 0, 'mod': 1, 'admin': 2, 'owner': 3 };

/**
 * Devuelve el nivel de un rol. Un rol desconocido (o manipulado) siempre
 * cae en el nivel mínimo para no habilitar comandos por accidente.
 */
export const getRoleLevel = (role) =>
    Object.prototype.hasOwnProperty.call(ROLE_LEVELS, role) ? ROLE_LEVELS[role] : 0;
