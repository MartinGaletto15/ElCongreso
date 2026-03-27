import { logger } from "../utils/logger.js";
import { t } from "../utils/translator.js";

export class MVP {
    constructor(context) {
        const { room, notify, state } = context;
        this.room = room;
        this.notify = notify;
        this.state = state;
    }

    // Método para calcular y anunciar el MVP
    async calculateAndAnnounceMVP() {
        const players = this.room.getPlayerList();
        let bestPlayer = null;
        let maxPoints = null;

        // 1. Iterar sobre todos los jugadores en la sala
        for (const p of players) {
            const session = this.state.getSession(p.id);

            // Solo consideramos jugadores activos y con datos
            if (session && !session.status.isAfk) {
                // 2. Calcular la puntuación
                // Fórmula: (Goles * 10) + (Asistencias * 7) - (Autogoles * 5)
                // Nota: Asumimos que los autogoles ya restan puntos en onTeamGoal
                const stats = session.match;
                session.match.mvpPoints = ((stats.goals * 10) + (stats.assists * 7) + (stats.touches * 0.1)) - (stats.ownGoals * 5);

                // 3. Comparar y actualizar al mejor
                if (session.match.mvpPoints > maxPoints || maxPoints === null) {
                    maxPoints = session.match.mvpPoints;
                    bestPlayer = p;
                }
            }
        }

        if (bestPlayer) {
            const session = this.state.getSession(bestPlayer.id);
            session.match.mvps++;
        }

        // 4. Anunciar el resultado
        if (bestPlayer && maxPoints) {
            const session = this.state.getSession(bestPlayer.id);
            this.notify.success(t("MATCH.MVP_ANNOUNCEMENT", {
                player: bestPlayer.name,
                score: maxPoints.toFixed(1),
                goals: session.match.goals,
                assists: session.match.assists,
                touches: session.match.touches
            }));
            logger.info(`🏆 MVP del partido: ${bestPlayer.name} con ${maxPoints} puntos.`);
        } else {
            logger.info("No se pudo determinar el MVP (partido corto o sin goles).");
        }
    }
}