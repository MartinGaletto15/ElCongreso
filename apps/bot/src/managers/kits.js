import { logger } from "../utils/logger.js";
import { kits } from "../utils/jerseys.js";
import { t } from "../utils/translator.js";

export class KitManager {
    constructor(context) {
        this.room = context.room;
        this.notify = context.notify;
    }

    /**
     * Selecciona y aplica uniformes aleatorios de la base de datos de jerseys.
     */
    setRandomDuelo() {
        try {
            const randomIndex = Math.floor(Math.random() * kits.izquierda.length);
            const redKit = kits.izquierda[randomIndex];
            const blueKit = kits.derecha.find(k => k.id === redKit.rival);

            if (!redKit || !blueKit) {
                logger.error("Error al cargar Kits de uniformes: No se encontró pareja de rival.");
                return;
            }

            this.room.setTeamColors(1, redKit.angle, 0xFFFFFF, redKit.colors);
            this.room.setTeamColors(2, blueKit.angle, 0xFFFFFF, blueKit.colors);

            logger.info(`Duelo: ${redKit.name} vs ${blueKit.name}`);
            this.notify.success(t("MATCH.KITS_SELECTED", {
                home: redKit.name,
                away: blueKit.name
            }));
        } catch (error) {
            logger.error(`Error en KitManager: ${error.message}`);
        }
    }
}
