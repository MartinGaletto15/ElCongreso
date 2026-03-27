import { logger } from "../utils/logger.js";
import { TRAINING_MAP, X2_MAP, X3_MAP } from "../maps/maps.js";
import { sleep } from "../utils/helpers.js";

export class StadiumManager {
    constructor(context) {
        this.room = context.room;
        this.state = context.state;
        this.currentMap = null;
        this.isChangingMap = false;
    }

    /**
     * Actualiza el estadio automáticamente según la cantidad de jugadores activos (No AFK).
     */
    async updateStadium() {
        if (this.isChangingMap) return;

        const activeCount = this.room.getPlayerList().filter(p => {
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
            this.room.stopGame();
            this.room.setCustomStadium(targetMap);
            this.currentMap = targetMap;
            await sleep(2000);
            this.room.startGame();
        } finally {
            this.isChangingMap = false;
        }
    }
}
