import { logger } from "../utils/logger.js";
import { t } from "../utils/translator.js";

export class AntiFloodManager {
    constructor(context) {
        const { room, state, notify } = context;
        this.room = room;
        this.state = state;
        this.notify = notify;

        // Configuración de sensibilidad
        this.MAX_REPEATED = 6;
        this.MAX_MESSAGES = 3;
        this.TIME_WINDOW = 2000; // 2 segundos
        this.WARNING_LIMIT = 3;
        this.MUTE_DURATION = 30000; // 30 segundos
    }

    /**
     * Inicia el monitoreo pasivo para limpiar mutes expirados.
     */
    startMonitoring() {
        setInterval(() => {
            const now = Date.now();
            this.room.getPlayerList().forEach(player => {
                const session = this.state.getSession(player.id);
                // Usamos Optional Chaining para evitar crashes si el jugador sale justo ahora
                const pSec = session?.persistence?.security;

                if (pSec?.isMuted && pSec.mutedUntil > 0 && now >= pSec.mutedUntil) {
                    this._unmutePlayer(player, session);
                }
            });
        }, 1000);
        logger.info('Monitor Anti-Flood iniciado.');
    }

    /**
     * Valida si un mensaje debe ser bloqueado por Flood o Repetición.
     */
    checkFlood(player, message) {
        const session = this.state.getSession(player.id);
        if (!session) return true;

        const now = Date.now();
        const pSec = session.persistence;

        // 1. Verificar si ya está muteado (Usando la ruta de persistencia corregida)
        if (pSec.isMuted) {
            if (now < pSec.mutedUntil) {
                // Si es un mute corto de advertencia, no mandamos spam de alertas
                if (!session.security.shortMute) {
                    const remaining = Math.ceil((pSec.mutedUntil - now) / 1000);
                    this.notify.alert(t("MODERATION.MUTE_ERROR_ACTIVE", { seconds: remaining }), player.id, true);
                }
                return false;
            }
            // Si el tiempo expiró, limpiamos antes de procesar el nuevo mensaje
            this._unmutePlayer(player, session);
        }

        // 2. Lógica de Mensajes Repetidos
        this._handleRepetition(session, message);

        // 3. Lógica de Ráfaga (Flood)
        session.security.msgHistory.push(now);
        session.security.msgHistory = session.security.msgHistory.filter(ts => now - ts <= this.TIME_WINDOW);

        // Determinar si es Spam (Repetición o Ráfaga)
        const isSpam = (session.security.repeatedMessageCount || 0) >= this.MAX_REPEATED ||
            session.security.msgHistory.length > this.MAX_MESSAGES;

        if (isSpam) {
            return this._applySanction(player, session, now);
        }

        return true;
    }

    // --- MÉTODOS PRIVADOS ---

    _handleRepetition(session, message) {
        // Guardamos en session.security (datos volátiles que no van a la DB)
        if (message && session.security.lastMessageContent === message) {
            session.security.repeatedMessageCount = (session.security.repeatedMessageCount || 0) + 1;
        } else {
            session.security.lastMessageContent = message;
            session.security.repeatedMessageCount = 1;
        }
    }

    _unmutePlayer(player, session) {
        const wasShort = session.security.shortMute;

        // Limpiamos la persistencia (lo que se enviará a la DB)
        session.persistence.security.isMuted = false;
        session.persistence.security.mutedUntil = 0;

        // Limpiamos el estado volátil
        session.security.shortMute = false;

        if (!wasShort) {
            session.security.spamStrikes = 0;
            logger.info(`Sanción cumplida: ${session.meta.name}`);
            this.notify.info(t("MODERATION.SILENCE_EXPIRED"), player.id);
        }
    }

    _applySanction(player, session, now) {
        session.security.msgHistory = [];
        session.security.repeatedMessageCount = 0;
        session.security.spamStrikes = (session.security.spamStrikes || 0) + 1;


        const pSec = session.persistence.security;

        if (session.security.spamStrikes >= this.WARNING_LIMIT) {
            // Sanción pesada (Mute real)
            session.security.shortMute = false;
            pSec.isMuted = true;
            pSec.mutedUntil = now + this.MUTE_DURATION;

            const sec = this.MUTE_DURATION / 1000;
            this.notify.alert(t("MODERATION.SPAM_SILENCE", { count: session.security.spamStrikes, seconds: sec }), player.id, true);
            logger.info(`ANTI-FLOOD: ${session.meta.name} MUTEADO por ${sec}s.`);
        } else {
            // Advertencia (Mute de 1.5s para interrumpir el spam)
            pSec.isMuted = true;
            pSec.mutedUntil = now + 1500;
            session.security.shortMute = true;
            this.notify.alert(t("MODERATION.SPAM_WARNING", { name: session.meta.name, count: session.security.spamStrikes }), player.id, false);
        }
        return false;
    }
}