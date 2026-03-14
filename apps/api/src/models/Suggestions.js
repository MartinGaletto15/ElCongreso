import { DataTypes } from "sequelize";
import { sequelize } from "../../db.js";

export const Suggestions = sequelize.define("suggestions", {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        allowNull: false,
        autoIncrement: true
    },
    auth: {
        type: DataTypes.STRING,
        allowNull: false,
        references: {
            model: "players",
            key: "auth"
        }
    },
    suggestion: {
        type: DataTypes.STRING,
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM("approved", "pending", "rejected", "in_progress", "finished"),
        allowNull: false,
        defaultValue: "pending"
    }
}, { timestamps: true });