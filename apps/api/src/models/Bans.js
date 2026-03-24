import { DataTypes } from "sequelize";
import { sequelize } from "../../db.js";

export const Bans = sequelize.define("bans", {
    auth: {
        type: DataTypes.STRING,
        primaryKey: true,
        allowNull: false,
        unique: true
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
    }
}, { timestamps: true });