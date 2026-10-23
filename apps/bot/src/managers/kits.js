import { DEFAULT_KITS } from "@congreso/shared";
import { KitsService } from "../api/KitsService.js";
import { logger } from "../utils/logger.js";
import { t } from "../utils/translator.js";

// Evita pegarle a la API en cada partido sin impedir que un cambio hecho
// desde el panel web se refleje en un tiempo razonable.
const CACHE_TTL_MS = 5 * 60 * 1000;

// Los kits del catálogo base conservan su bloque político al asignar equipos.
// Los kits creados desde el panel no tienen lado y se sortean.
const KIT_SIDES = new Map(DEFAULT_KITS.map(kit => [kit.id, kit.side]));

/**
 * Normaliza un color de la API. Sequelize devuelve los INTEGER de SQLite como
 * números y los colores del campo `colors` como strings (pueden ser decimales
 * o hexadecimales, según cómo los haya guardado el panel).
 */
const parseColor = (value) => {
    if (typeof value === "number") {
        return Number.isFinite(value) ? value : null;
    }

    if (typeof value !== "string") return null;

    const color = value.trim();
    if (!color) return null;

    if (color.startsWith("#")) {
        const parsed = Number.parseInt(color.slice(1), 16);
        return Number.isNaN(parsed) ? null : parsed;
    }

    if (color.toLowerCase().startsWith("0x")) {
        const parsed = Number.parseInt(color.slice(2), 16);
        return Number.isNaN(parsed) ? null : parsed;
    }

    const parsed = Number(color);
    if (Number.isFinite(parsed)) return parsed;

    // El panel puede guardar hexadecimal sin prefijo (ej. "E6413D").
    if (/^[0-9a-fA-F]{6}$/.test(color)) {
        const parsedHex = Number.parseInt(color, 16);
        return Number.isNaN(parsedHex) ? null : parsedHex;
    }

    return null;
};

const normalizeKit = (kit) => {
    if (!kit || !kit.id) return null;

    const colors = (Array.isArray(kit.colors) ? kit.colors : [])
        .map(parseColor)
        .filter(color => color !== null)
        .slice(0, 3);

    if (colors.length === 0) {
        logger.warn(`[KITS] Kit '${kit.id}' ignorado: no tiene colores válidos.`);
        return null;
    }

    const angle = Number(kit.angle);

    return {
        id: kit.id,
        name: kit.name || kit.id,
        angle: Number.isFinite(angle) ? angle : 0,
        textColor: parseColor(kit.textColor) ?? 0xFFFFFF,
        colors,
        rivalId: kit.rivalId || null
    };
};

export class KitManager {
    constructor(context) {
        this.room = context.room;
        this.notify = context.notify;

        this._kits = [];
        this._lastFetch = 0;
        this._pendingFetch = null;
    }

    /**
     * Selecciona una pareja de kits rivales y los aplica a los equipos.
     * La API es la fuente principal; el catálogo compartido queda como respaldo.
     */
    async setRandomDuelo() {
        try {
            const kits = await this._getKits();
            const pair = this._pickPair(kits);

            if (!pair) {
                logger.error("[KITS] No se encontró una pareja de equipaciones válida.");
                return;
            }

            // El catálogo base define qué bloque va a cada lado; para los kits
            // personalizados (sin lado definido) el orden se sortea.
            const [home, away] = this._orderPair(pair);

            this.room.setTeamColors(1, home.angle, home.textColor, home.colors);
            this.room.setTeamColors(2, away.angle, away.textColor, away.colors);

            logger.info(`Duelo: ${home.name} vs ${away.name}`);
            this.notify.success(t("MATCH.KITS_SELECTED", {
                home: home.name,
                away: away.name
            }));
        } catch (error) {
            logger.error(`Error en KitManager: ${error.message}`);
        }
    }

    async _getKits() {
        const isFresh = this._kits.length > 0 && Date.now() - this._lastFetch < CACHE_TTL_MS;
        if (isFresh) return this._kits;

        // Varios inicios de partido seguidos comparten la misma petición.
        if (!this._pendingFetch) {
            this._pendingFetch = this._fetchKits();
        }

        try {
            return await this._pendingFetch;
        } finally {
            this._pendingFetch = null;
        }
    }

    async _fetchKits() {
        const response = await KitsService.getAll();
        const remoteKits = Array.isArray(response)
            ? response.map(normalizeKit).filter(Boolean)
            : [];

        if (remoteKits.length > 0) {
            this._kits = remoteKits;
            this._lastFetch = Date.now();
            return remoteKits;
        }

        // Si la API falla pero ya teníamos un catálogo, seguimos usándolo.
        if (this._kits.length > 0) {
            logger.warn("[KITS] La API no devolvió kits; se mantiene el catálogo cacheado.");
            return this._kits;
        }

        logger.warn("[KITS] La API no devolvió kits; se usa el catálogo local.");
        this._kits = DEFAULT_KITS.map(normalizeKit).filter(Boolean);
        this._lastFetch = Date.now();
        return this._kits;
    }

    /**
     * Ordena la pareja para que el bloque de izquierda juegue como local.
     * Si ninguno (o ambos) tiene lado definido, se sortea.
     */
    _orderPair([first, second]) {
        const firstSide = KIT_SIDES.get(first.id);
        const secondSide = KIT_SIDES.get(second.id);

        if (firstSide === secondSide) {
            return Math.random() < 0.5 ? [first, second] : [second, first];
        }

        return firstSide === "left" ? [first, second] : [second, first];
    }

    /**
     * Busca un kit con rival definido (y presente) y devuelve la pareja.
     * Si el catálogo no tiene rivalidades utilizables, arma una pareja con
     * dos kits distintos para no dejar los equipos sin colores.
     */
    _pickPair(kits) {
        if (kits.length === 0) return null;

        const byId = new Map(kits.map(kit => [kit.id, kit]));
        const rivalries = kits.filter(kit => kit.rivalId && byId.has(kit.rivalId));

        if (rivalries.length > 0) {
            const home = rivalries[Math.floor(Math.random() * rivalries.length)];
            return [home, byId.get(home.rivalId)];
        }

        if (kits.length < 2) return null;

        const firstIndex = Math.floor(Math.random() * kits.length);
        let secondIndex = Math.floor(Math.random() * (kits.length - 1));
        if (secondIndex >= firstIndex) secondIndex++;

        return [kits[firstIndex], kits[secondIndex]];
    }
}
