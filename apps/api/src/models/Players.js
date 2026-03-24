import { DataTypes } from "sequelize";
import { sequelize } from "../../db.js";
import { PLAYER_SCHEMA } from "@congreso/shared";

const columns = {};

Object.keys(PLAYER_SCHEMA).forEach(field => {
    const config = PLAYER_SCHEMA[field];

    // Definimos el tipo básico
    let sequelizeType;
    switch (config.type) {
        case "number": sequelizeType = DataTypes.INTEGER; break;
        case "boolean": sequelizeType = DataTypes.BOOLEAN; break;
        case "date": sequelizeType = DataTypes.DATE; break;
        case "enum": sequelizeType = DataTypes.ENUM(...config.values); break;
        default: sequelizeType = DataTypes.STRING;
    }

    columns[field] = {
        type: sequelizeType,
        allowNull: field === 'mutedUntil', // Permitimos null solo en fechas o campos específicos
        defaultValue: config.default,
        primaryKey: config.primaryKey || false
    };
});

columns['idTempHaxball'] = {
    type: DataTypes.INTEGER,
    allowNull: true
};

export const Players = sequelize.define("players", columns, { timestamps: true });