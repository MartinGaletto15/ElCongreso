import { logger } from "../utils/logger.js";
import { TRAINING_MAP, X2_MAP, X3_MAP } from "../maps/maps.js";
import { sleep } from "../utils/helpers.js";

export class StadiumManager {
    constructor(context) {
        this.room = context.room;
        this.state = context.state;
        this.currentMap = null;
        this.isChangingMap = false;
        // Hook opcional para esperar el guardado disparado por stopGame.
        this.waitForPendingSave = null;
    }

    /**
     * Actualiza el estadio automáticamente según la cantidad de jugadores activos (No AFK).
     * @param {{ restart?: boolean }} options - Cuando restart es false, solo
     * cambia el mapa sin detener/iniciar el partido (el llamador controla el flujo).
     */
    async updateStadium({ restart = true } = {}) {
        if (this.isChangingMap) return;

        // Solo cuentan los jugadores en cancha (team !== 0); los espectadores
        // no deben influir en la elección del recinto.
        const activeCount = this.room.getPlayerList().filter(p => {
            if (p.team === 0) return false;
            const session = this.state.getSession(p.id);
            return session && !session.status.isAfk;
        }).length;

        let targetMap;
        if (activeCount <= 1) targetMap = TRAINING_MAP;
        else if (activeCount < 5) targetMap = X2_MAP;
        else targetMap = X3_MAP;

        if (this.currentMap === targetMap) return;

        this.isChangingMap = true;
        try {
            logger.info(`🏟️ Cambiando recinto a: ${activeCount} jugadores activos...`);
            if (restart) this.room.stopGame();
            this.room.setCustomStadium(targetMap);
            this.currentMap = targetMap;
            if (restart) {
                await sleep(2000);
                // No iniciamos hasta que la persistencia de onGameStop termine.
                if (this.waitForPendingSave) await this.waitForPendingSave();
                this.room.startGame();
            }
        } finally {
            this.isChangingMap = false;
        }
    }
}
