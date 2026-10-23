import { DataTypes } from "sequelize";
import { sequelize } from "../../db.js";

// Un ban es un registro histórico: cada sanción crea una fila nueva.
// `auth` deja de ser PK/unique para permitir varias sanciones por jugador.
export const Bans = sequelize.define("bans", {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    auth: {
        type: DataTypes.STRING,
        allowNull: false
    },
    authAdmin: {
        type: DataTypes.STRING,
        allowNull: false,
        references: {
            model: "players",
            key: "auth"
        }
    },
    reason: {
        type: DataTypes.STRING,
        allowNull: false
    },
    expiresAt: {
        type: DataTypes.DATE,
        allowNull: false
    },
    typeof: {
        type: DataTypes.ENUM("BanWarns", "FastBan", "StandarBan", "WeekBan", "PermaBan"),
        allowNull: false
    },
    // Se completa cuando el ban se revoca o es reemplazado por uno nuevo.
    revokedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null
    }
}, {
    timestamps: true,
    indexes: [
        { fields: ["auth"] },
        { fields: ["auth", "expiresAt"] }
    ]
});
