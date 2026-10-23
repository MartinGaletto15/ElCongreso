import { DEFAULT_KITS } from "@congreso/shared";
import { Kits } from "../models/index.js";
import { logger } from "../utils/logger.js";

/**
 * Carga el catálogo base de equipaciones en una base recién creada.
 * Si ya existen kits no toca nada: la API es la fuente de verdad y las
 * ediciones hechas desde el panel deben conservarse.
 */
export const seedDefaultKits = async () => {
    try {
        const existingKits = await Kits.count();
        if (existingKits > 0) return;

        const kits = DEFAULT_KITS.map(({ id, name, textColor, colors, angle, rivalId }) => ({
            id,
            name,
            textColor,
            colors,
            angle,
            rivalId
        }));

        await Kits.bulkCreate(kits);
        logger.info(`[KITS] Catálogo inicial cargado (${kits.length} equipaciones).`);
    } catch (error) {
        logger.error(`[KITS] No se pudo cargar el catálogo inicial: ${error.message}`);
    }
};
