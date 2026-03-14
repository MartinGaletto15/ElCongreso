import { logger } from "../logs/logger.js";
import { t } from "../utils/translator.js";

export class DevCommandManager {
    constructor(room, notify, state, gameEvents) {
        this.room = room;
        this.notify = notify;
        this.state = state;
        this.gameEvents = gameEvents;

        // Diccionario de comandos para evitar el switch gigante
        this.commands = {
            "helpdev": (p) => this._cmdHelp(p),
            "msg": (p) => this._cmdToggleMsg(p),
            "info": (p, args) => this._cmdPlayerInfo(p, args),
            "testmsg": (p) => this._cmdTestMessages(p),
            "infoafk": (p, args) => this._cmdInfoAFK(p, args),
            "mvp": (p) => this._cmdAnalyzeMVP(p),
            "playtime": (p, args) => this._cmdPlayTime(p, args)
        };
    }


    // Ejecuta un comando de desarrollador si existe.
    // @returns {boolean} true si no es un comando dev, false si lo procesó.

    execute(player, command, params) {
        const action = this.commands[command];
        if (action) {
            action(player, params);
            return false;
        }
        return true;
    }

    // --- IMPLEMENTACIÓN DE COMANDOS ---

    _cmdHelp(player) {
        this.notify.info(t("COMMANDS.HELP_DEV"), player.id);
    }

    _cmdToggleMsg(player) {
        const session = this.state.getSession(player.id);
        if (session) {
            session.status.seeMsg = !session.status.seeMsg;
            const statusStr = session.status.seeMsg ? "Habilitados" : "Deshabilitados";
            logger.info(`Dev ${player.name} ${statusStr.toLowerCase()} mensajes de llegada.`);
            this.notify.success(t("DEV.ARRIVAL_MSG_STATUS", { status: statusStr }), player.id);
        }
    }

    _cmdPlayerInfo(player, params) {
        const targetId = parseInt(params[0]);
        if (isNaN(targetId)) return this.notify.alert(t("DEV.ERROR_SPECIFY_ID"), player.id, true);

        const targetPlayer = this.room.getPlayer(targetId);
        const targetSession = this.state.getSession(targetId);

        if (!targetPlayer || !targetSession) {
            return this.notify.alert(t("DEV.ERROR_PLAYER_NOT_FOUND"), player.id, true);
        }

        const ficha = this._buildTechSheet(targetPlayer, targetSession);
        this.notify.debug(ficha, player.id);
    }

    _cmdInfoAFK(player, params) {
        const session = this.state.getSession(player.id);
        if (!session) return;

        // Caso 1: Detener monitoreo activo
        if (session.status.afkMonitor) {
            this._stopAFKMonitor(session);
            return this.notify.info(t("DEV.AFK_MONITOR_ENDED"), player.id);
        }

        // Caso 2: Reporte General (sin ID)
        if (!params[0]) {
            return this._sendGeneralAFKReport(player);
        }

        // Caso 3: Iniciar monitoreo individual (con ID)
        this._startAFKMonitor(player, session, parseInt(params[0]));
    }

    // --- HELPERS PRIVADOS ---

    _buildTechSheet(p, s) {
        return `PERFIL: ${p.name} (ID: ${p.id})\n` +
            `----------------------------------------\n` +
            `ESTADO: AFK: ${s.status.isAfk} | Act: ${s.status.lastActivity}\n` +
            `🛡️ RANGO: Rol: ${s.entity.role} | Rep: ${s.entity.reputation}\n` +
            `🌐 AUTH: ${s.meta.auth.slice(0, 20)}...`;
    }

    _sendGeneralAFKReport(player) {
        const players = this.room.getPlayerList().filter(p => p.team !== 0);
        if (players.length === 0) return this.notify.alert(t("DEV.WARN_NO_PLAYERS"), player.id, false);

        let report = "📋 REPORTE ACTIVIDAD:\n";
        players.forEach(p => {
            const s = this.state.getSession(p.id);
            report += `• ${p.name}: ${s ? s.status.afkCounter : '?'}s | ${s?.status.isAfk ? "🚫" : "✅"}\n`;
        });
        this.notify.info(report, player.id);
    }

    _startAFKMonitor(dev, devSession, targetId) {
        const target = this.room.getPlayer(targetId);
        const tSession = this.state.getSession(targetId);

        if (!target || !tSession) return this.notify.alert(t("DEV.ERROR_PLAYER_NOT_FOUND"), dev.id, true);

        devSession.status.afkMonitor = setInterval(() => {
            const current = this.room.getPlayer(targetId);
            if (!current) {
                this._stopAFKMonitor(devSession);
                return this.notify.alert(t("DEV.AFK_MONITORED_LEFT"), dev.id, false);
            }
            this.notify.info(t("DEV.AFK_TRACE", { name: current.name, counter: tSession.status.afkCounter }), dev.id);
        }, 1000);

        this.notify.success(t("DEV.AFK_MONITOR_STARTED", { name: target.name, id: targetId }), dev.id);
    }

    _stopAFKMonitor(session) {
        clearInterval(session.status.afkMonitor);
        session.status.afkMonitor = null;
    }

    _cmdTestMessages(p) {
        // Ejecuta todos los tipos de notificaciones para testear colores
        Object.keys(this.notify).forEach(key => {
            if (typeof this.notify[key] === 'function') this.notify[key](`Test ${key}`, p.id);
        });
    }

    _cmdAnalyzeMVP(player) {
        const players = this.room.getPlayerList();
        const scores = [];

        players.forEach(p => {
            const session = this.state.getSession(p.id);
            if (session) {
                const stats = session.matchStats;
                // Misma fórmula que en MVP.js
                const score = ((stats.goals * 10) + (stats.assists * 7) + (stats.touches * 0.1)) - (stats.ownGoals * 5);
                scores.push({
                    name: p.name,
                    id: p.id,
                    score: score,
                    goals: stats.goals,
                    assists: stats.assists,
                    touches: stats.touches
                });
            }
        });

        // Ordenar por puntaje descendente
        scores.sort((a, b) => b.score - a.score);

        let report = t("DEV.MVP_ANALYSIS_HEADER") + "\n";
        scores.forEach((s, index) => {
            report += t("DEV.MVP_ANALYSIS_ROW", {
                rank: index + 1,
                name: s.name,
                id: s.id,
                score: s.score.toFixed(1),
                goals: s.goals,
                assists: s.assists,
                touches: s.touches
            }) + "\n";
        });

        this.notify.info(report, player.id);
    }

    _cmdPlayTime(player, params) {
        let targetId = player.id; // Default to self

        if (params[0]) {
            const parsedId = parseInt(params[0]);
            if (!isNaN(parsedId)) {
                targetId = parsedId;
            }
        }

        const targetPlayer = this.room.getPlayer(targetId);
        if (!targetPlayer) return this.notify.alert(t("DEV.ERROR_PLAYER_NOT_FOUND"), player.id, false);

        const timeMs = this.gameEvents.getPlayerPlayTime(targetId);
        const timeSeconds = (timeMs / 1000).toFixed(1);

        this.notify.info(`⏱️ Tiempo jugado por ${targetPlayer.name} (Sesión actual): ${timeSeconds}s`, player.id);
    }
}