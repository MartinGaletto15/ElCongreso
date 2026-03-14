import { PLAYER_SCHEMA } from "@congreso/shared";

export const toPlayerDTO = (dbData) => {
    const dto = {};

    // Recorremos el esquema para construir el objeto limpio
    Object.keys(PLAYER_SCHEMA).forEach(field => {
        const config = PLAYER_SCHEMA[field];
        const value = dbData[field];

        // Si el dato de la DB es válido, lo usamos; si no, el default del esquema
        if (value !== undefined && value !== null) {
            dto[field] = value;
        } else {
            dto[field] = config.default;
        }
    });

    return dto;
};