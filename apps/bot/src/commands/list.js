import { logger } from "../utils/logger.js";
import { t } from "../utils/translator.js";
import { BansService } from "../api/BansService.js";
import { SuggestionService } from "../api/SuggestionService.js";

/**
 * RANGOS DE PERMISOS:
 * 0: Player | 1: Mod | 2: Admin | 3: Owner (Developer)
 */
export const ROLE_LEVELS = { 'player': 0, 'mod': 1, 'admin': 2, 'owner': 3 };

// HELPER: Validación de objetivos para comandos de moderación
const validateTarget = (ctx, player, args, defaultReason) => {
    const targetId = parseInt(args[0]);
    if (isNaN(targetId)) {
        ctx.notify.alert(t("COMMANDS.KICK_USAGE_ERROR"), player.id, true);
        return null;
    }

    const target = ctx.room.getPlayer(targetId);
    if (!target) {
        ctx.notify.alert(t("DEV.ERROR_PLAYER_NOT_FOUND"), player.id, true);
        return null;
    }

    const reason = args.slice(2).join(" ") || defaultReason;

    // Verificación de Jerarquía
    const pSession = ctx.state.getSession(player.id);
    const tSession = ctx.state.getSession(targetId);

    if (pSession && tSession) {
        const pLevel = ROLE_LEVELS[pSession.persistence.role] || 0;
        const tLevel = ROLE_LEVELS[tSession.persistence.role] || 0;
        if (pLevel <= tLevel) {
            ctx.notify.alert(t("MODERATION.HIERARCHY_ERROR"), player.id);
            return null;
        }
    }

    return { id: targetId, player: target, reason, pSession, tSession };
};

export const commands = [
    // --- PLAYER COMMANDS ---
    {
        name: "help",
        description: "Muestra la lista de comandos disponibles.",
        permission: 0,
        execute: (ctx, player) => {
            const session = ctx.state.getSession(player.id);
            const playerRole = session?.persistence?.role || 'player';
            const playerLevel = ROLE_LEVELS[playerRole];

            const availableCmds = commands
                .filter(cmd => playerLevel >= cmd.permission)
                .map(cmd => `!${cmd.name}`)
                .join(", ");

            ctx.notify.infoSmall(`📋 COMANDOS DISPONIBLES (${playerRole.toUpperCase()}):\n${availableCmds}`, player.id);
        }
    },
    {
        name: "afk",
        aliases: ["back", "vuelvo"],
        permission: 0,
        execute: (ctx, player) => ctx.afk.handleCommand(player)
    },
    {
        name: "bb",
        permission: 0,
        execute: (ctx, player) => ctx.room.kickPlayer(player.id, "¡Hasta la próxima!", false)
    },
    {
        name: "ds",
        description: "Enlace al Discord oficial.",
        permission: 0,
        execute: (ctx, player) => ctx.notify.info(t("COMMANDS.DISCORD_LINK", { url: "https://discord.gg/vDAhFCJrhY" }), player.id)
    },
    {
        name: "ids",
        description: "Lista de ciudadanos y sus IDs.",
        permission: 0,
        execute: (ctx, player) => {
            const list = ctx.room.getPlayerList().map(p => `${p.name}: ${p.id}`).join(" | ");
            ctx.notify.infoSmall(`👥 CIUDADANOS: ${list}`, player.id);
        }
    },
    {
        name: "me",
        description: "Muestra tus estadísticas relevantes.",
        permission: 0,
        execute: (ctx, player) => {
            const session = ctx.state.getSession(player.id);
            if (!session || !session.persistence) return;

            const db = session.persistence;
            const totalMatches = (db.wins || 0) + (db.losses || 0);
            const winRate = totalMatches > 0 ? (((db.wins || 0) / totalMatches) * 100).toFixed(1) : 0;

            const msg = `📊 ESTADÍSTICAS DE ${player.name}:\n⚽ Goles: ${db.goals || 0} | 👟 Asistencias: ${db.assists || 0} | 🥅 En contra: ${db.ownGoals || 0}\n🌟 MVPs: ${db.mvps || 0} | ⚠️ Warns: ${db.warns || 0}\n🏆 Victorias: ${db.wins || 0} | ❌ Derrotas: ${db.losses || 0} | 📈 WinRate: ${winRate}%`;

            ctx.notify.info(msg, player.id);
        }
    },
    {
        name: "sugerencia",
        permission: 0,
        execute: async (ctx, player, args) => {
            const msg = args.join(" ").trim();
            if (!msg) return ctx.notify.alert(t("COMMANDS.SUGGESTION_ERROR"), player.id, true);

            const session = ctx.state.getSession(player.id);
            const auth = session?.meta?.auth;

            if (auth) {
                await SuggestionService.create({ auth, suggestion: msg });
                ctx.notify.success(t("COMMANDS.SUGGESTION_RECEIVED"), player.id);
            }

            logger.sugerencia(player, msg);
        }
    },
    {
        name: "votekick",
        permission: 0,
        execute: (ctx, player, args) => ctx.votes.vote(player, args[0])
    },
    {
        name: "si",
        permission: 0,
        execute: (ctx, player) => {
            const target = ctx.votes.playerToKick;
            if (target) ctx.votes.vote(player, target.id);
        }
    },

    // --- ADMIN / MODERATION COMMANDS ---
    {
        name: "rr",
        permission: 2,
        execute: (ctx, player) => {
            ctx.room.stopGame(); ctx.room.startGame();
            ctx.notify.success(t("COMMANDS.ADMIN_RESTART"), player.id);
        }
    },
    {
        name: "adminkick",
        permission: 1,
        execute: (ctx, player, args) => {
            const target = validateTarget(ctx, player, args, "Expulsado por la autoridad.");
            if (target) ctx.room.kickPlayer(target.id, target.reason, false);
        }
    },
    {
        name: "adminwarn",
        permission: 1,
        execute: async (ctx, player, args) => {
            const target = validateTarget(ctx, player, args, "Advertencia administrativa.");
            if (!target) return;

            const res = await BansService.addWarn(target.tSession.persistence.auth);
            if (res && res.status === 200) {
                const warns = res.data.warns;
                if (warns >= 3) {
                    await BansService.create({
                        auth: target.tSession.persistence.auth,
                        authAdmin: target.pSession.persistence.auth,
                        reason: "Acumulación de 3 advertencias.",
                        duration: 24,
                        typeBan: "BanWarns"
                    });
                    ctx.room.kickPlayer(target.id, "Baneado 24h por acumulación de advertencias.", false);
                } else {
                    ctx.room.sendAnnouncement(`⚠️ [ADVERTENCIA] ${target.player.name} (${warns}/3). Motivo: ${target.reason}`, null, 0xFFFF00, "bold");
                }
            }
        }
    },
    {
        name: "adminban",
        permission: 2,
        execute: async (ctx, player, args) => {
            const target = validateTarget(ctx, player, args, "Baneado por la autoridad.");
            if (!target) return;

            const typeBan = args[1];
            let duration = 24;
            let apiType = "StandarBan";

            if (typeBan === "2") { duration = 168; apiType = "WeekBan"; }
            else if (typeBan === "3") { duration = 9999; apiType = "PermaBan"; }

            const res = await BansService.create({
                auth: target.tSession.persistence.auth,
                authAdmin: target.pSession.persistence.auth,
                reason: target.reason,
                duration,
                typeBan: apiType
            });

            if (res.status === 201) ctx.room.kickPlayer(target.id, target.reason, false);
        }
    },

    // --- DEVELOPER / OWNER COMMANDS ---
    {
        name: "msg",
        description: "Activa/Desactiva tus mensajes de llegada.",
        permission: 3,
        execute: (ctx, player) => {
            const session = ctx.state.getSession(player.id);
            session.status.seeMsg = !session.status.seeMsg;
            ctx.notify.success(`Mensajes de llegada: ${session.status.seeMsg ? "ON" : "OFF"}`, player.id);
        }
    },
    {
        name: "info",
        permission: 3,
        execute: (ctx, player, args) => {
            const targetId = parseInt(args[0]);
            const target = ctx.room.getPlayer(targetId);
            const session = ctx.state.getSession(targetId);
            if (!target || !session) return ctx.notify.alert("Ciudadano no encontrado.", player.id);

            const info = `PERFIL: ${target.name} (ID: ${target.id})\n` +
                `AFK: ${session.status.isAfk} | Rango: ${session.persistence.role}\n` +
                `Auth: ${session.meta.auth.slice(0, 15)}...`;
            ctx.notify.debug(info, player.id);
        }
    }
];
