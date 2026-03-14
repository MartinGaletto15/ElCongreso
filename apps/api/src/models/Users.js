import { DataTypes } from "sequelize";
import { sequelize } from "../../db.js";

export const Users = sequelize.define("users", {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    // Vinculamos la cuenta web con el auth de Haxball
    auth: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
    },
    name: { type: DataTypes.STRING, allowNull: false },
    lastname: { type: DataTypes.STRING, allowNull: false },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: { isEmail: true }
    },
    password: { type: DataTypes.STRING, allowNull: false },
    // Nivel de acceso al panel web (ej: SuperAdmin, Moderator)
    webRole: {
        type: DataTypes.ENUM("superadmin", "admin", "mod", "viewer"),
        defaultValue: "viewer"
    }
}, { timestamps: true });