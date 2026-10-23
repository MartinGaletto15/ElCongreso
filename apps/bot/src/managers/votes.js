import { logger } from "../utils/logger.js";
import { t } from "../utils/translator.js";
import { getRoleLevel } from "../utils/roles.js";

export class VoteManager {
    constructor(context) {
        const { room, notify, state, bans } = context;
        this.room = room;
        this.notify = notify;
        this.state = state;
        this.bans = bans;
        this.votes = new Set();
        this.voterNames = [];
        this.playerToKick = null;
        this.timeout = null;
    }

    vote(player, rawTargetId) {
        // Normalizamos el ID: puede llegar como string desde el chat.
        const targetId = Number(rawTargetId);
        if (!Number.isInteger(targetId)) {
            return this.notify.vote(t("VOTING.TARGET_NOT_FOUND"), player.id);
        }

        // 1. Verificamos si ya hay una votación en curso
        if (this.playerToKick && this.playerToKick.id !== targetId) {
            this.notify.vote(t("VOTING.ACTIVE_VOTE_EXISTS", { name: this.playerToKick.name }), player.id);
            return;
        }

        // 2. Si es el primer voto, iniciamos el proceso
        if (!this.playerToKick) {
            const target = this.room.getPlayer(targetId);
            if (!target) return this.notify.vote(t("VOTING.TARGET_NOT_FOUND"), player.id);

            // --- JERARQUÍA EN VOTICIÓN ---
            const executorSession = this.state.getSession(player.id);
            const targetSession = this.state.getSession(targetId);

            if (executorSession && targetSession) {
                const executorLevel = getRoleLevel(executorSession.persistence.role);
                const targetLevel = getRoleLevel(targetSession.persistence.role);

                // Un player no puede iniciar votación contra alguien de rango superior.
                if (targetLevel > 0 && executorLevel <= targetLevel) {
                    this.notify.alert(t("MODERATION.HIERARCHY_ERROR"), player.id);
                    return;
                }
            }

            this.playerToKick = target;
            this.timeout = this._startTimeout();
            logger.info(`JUICIO POLÍTICO: Iniciado por ${player.name} contra ${target.name}`);
            this.notify.vote(t("VOTING.VOTE_STARTED", { player: player.name, target: target.name }));
            this.notify.vote(t("VOTING.VOTE_INFO"));
        }

        // 3. Registrar el voto si no votó antes
        if (this.votes.has(player.id)) {
            this.notify.vote(t("VOTING.ALREADY_VOTED"), player.id);
            return;
        }

        this.votes.add(player.id);
        this.voterNames.push(player.name);
        logger.info(`VOTO: ${player.name} votó a favor. Total: ${this.votes.size} votos.`);

        this._checkResults();
    }

    _checkResults() {
        const playersList = this.room.getPlayerList();
        const currentVotes = this.votes.size;
        // Quórum: Necesitamos más de la mitad de los presentes (mínimo 2 votos para evitar auto-kicks)
        const needVotes = Math.max(2, Math.ceil(playersList.length / 2));

        if (currentVotes >= needVotes) {
            this._executeKick();
        } else {
            this.notify.vote(t("VOTING.VOTE_REGISTERED", { current: currentVotes, needed: needVotes }));
        }
    }

    async _executeKick() {
        if (!this.playerToKick) return;
        const namesList = this.voterNames.join(", ");
        const targetAuth = this.state.getSession(this.playerToKick.id)?.persistence.auth;

        logger.info(`KICK: ${this.playerToKick.name} expulsado por votación. Votantes: ${namesList}`);
        this.notify.vote(t("VOTING.KICK_EXECUTED", { name: this.playerToKick.name, voters: namesList }));

        // Registramos el baneo en la API (1 hora)
        if (targetAuth) {
            await this.bans.create({
                auth: targetAuth,
                authAdmin: "System",
                reason: "Expulsado por votación popular.",
                duration: 1,
                typeBan: 'StandarBan'
            });
        }

        this.room.kickPlayer(this.playerToKick.id, "Expulsado por votación popular. [1 hora]", false);
        this._restartVote();
    }

    _startTimeout() {
        if (this.timeout) clearTimeout(this.timeout);
        return setTimeout(() => {
            if (this.playerToKick) {
                logger.info(`VOTACIÓN FINALIZADA: No se alcanzó quórum para kickear a ${this.playerToKick.name}`);
                this.notify.vote(t("VOTING.SESSION_CLOSED", { name: this.playerToKick.name }));
                this._restartVote();
            }
        }, 90000);
    }

    _restartVote() {
        if (this.timeout) clearTimeout(this.timeout);
        this.votes.clear();
        this.voterNames = [];
        this.playerToKick = null;
        this.timeout = null;
    }


}