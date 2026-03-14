export const PLAYER_SCHEMA = {
    // Identificación y Meta
    auth: {
        type: "string",
        default: "",
        primaryKey: true
    },
    username: {
        type: "string",
        default: "Ciudadano"
    },
    role: {
        type: "enum",
        values: ['player', 'admin', 'mod', 'owner'],
        default: "player"
    },

    // Moderación
    reputation: {
        type: "number",
        default: 0
    },
    warns: {
        type: "number",
        default: 0
    },
    isMuted: {
        type: "boolean",
        default: false
    },
    mutedUntil: {
        type: "date",
        default: null
    },

    // Estadísticas Globales
    mvps: {
        type: "number",
        default: 0
    },
    goals: {
        type: "number",
        default: 0
    },
    ownGoals: {
        type: "number",
        default: 0
    },
    assists: {
        type: "number",
        default: 0
    },
    touches: {
        type: "number",
        default: 0
    },
    wins: {
        type: "number",
        default: 0
    },
    losses: {
        type: "number",
        default: 0
    }
};