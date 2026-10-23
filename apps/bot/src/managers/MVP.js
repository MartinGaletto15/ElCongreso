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
        // Los espectadores (team 0) no juegan ni pueden ser MVP.
        const players = this.room.getPlayerList().filter(p => p.team !== 0);
        let bestPlayer = null;
        let maxPoints = null;

        // 1. Iterar sobre los jugadores que efectivamente jugaron
        for (const p of players) {
            const session = this.state.getSession(p.id);

            // Solo consideramos jugadores activos y con datos
            if (session && !session.status.isAfk && session.match) {
                // 2. Calcular la puntuación
                // Fórmula: (Goles * 10) + (Asistencias * 7) - (Autogoles * 5)
                // Nota: Asumimos que los autogoles ya restan puntos en onTeamGoal
                const stats = session.match;
                const points = ((stats.goals * 10) + (stats.assists * 7) + (stats.touches * 0.1)) - (stats.ownGoals * 5);
                session.match.mvpPoints = Number.isFinite(points) ? points : 0;

                // 3. Comparar y actualizar al mejor
                if (maxPoints === null || session.match.mvpPoints > maxPoints) {
                    maxPoints = session.match.mvpPoints;
                    bestPlayer = p;
                }
            }
        }

        // 4. Solo se otorga el MVP si hubo una actuación positiva; de lo
        // contrario no se incrementa la estadística ni se anuncia nada.
        if (bestPlayer && maxPoints > 0) {
            const session = this.state.getSession(bestPlayer.id);
            session.match.mvps++;
            this.notify.success(t("MATCH.MVP_ANNOUNCEMENT", {
                player: bestPlayer.name
            }));
            logger.info(`🏆 MVP del partido: ${bestPlayer.name} con ${maxPoints} puntos.`);
        } else {
            logger.info("No se pudo determinar el MVP (partido corto o sin goles).");
        }
    }
}