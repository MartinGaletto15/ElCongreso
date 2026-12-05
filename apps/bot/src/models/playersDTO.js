import { PLAYER_SCHEMA } from "@congreso/shared";

// Convierte el valor crudo de la API/DB al tipo que usa el bot en memoria.
// Las fechas se guardan como timestamp (ms) para poder compararlas con Date.now().
const normalizeValue = (config, value) => {
    if (config.type === "date") {
        const timestamp = value instanceof Date ? value.getTime() : new Date(value).getTime();
        return Number.isNaN(timestamp) ? config.default : timestamp;
    }

    return value;
};

export const toPlayerDTO = (dbData) => {
    const dto = {};

    // Recorremos el esquema para construir el objeto limpio
    Object.keys(PLAYER_SCHEMA).forEach(field => {
        const config = PLAYER_SCHEMA[field];
        const value = dbData[field];

        // Si el dato de la DB es válido, lo usamos; si no, el default del esquema
        if (value !== undefined && value !== null) {
            dto[field] = normalizeValue(config, value);
        } else {
            dto[field] = config.default;
        }
    });

    return dto;
};