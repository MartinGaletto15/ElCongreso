import { DataTypes } from "sequelize";
import { sequelize } from "../../db.js";

export const Kits = sequelize.define("kits", {
    id: {
        type: DataTypes.STRING,
        primaryKey: true,
        allowNull: false,
        unique: true
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    textColor: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    // Sqlite no soporta arrays, por lo que usamos strings
    colors: {
        type: DataTypes.STRING, // En la DB es un string: "FF0000,00FF00"
        allowNull: false,
        get() {
            // Cuando pidas 'kit.colors', te devuelve un Array ['FF0000', '00FF00']
            const rawValue = this.getDataValue('colors');
            return rawValue ? rawValue.split(',') : [];
        },
        set(val) {
            // Cuando guardes un Array ['FF', '00'], lo guarda como "FF,00"
            if (Array.isArray(val)) {
                this.setDataValue('colors', val.join(','));
            } else {
                this.setDataValue('colors', val);
            }
        }
    },
    angle: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    // La referencia a sí mismo
    rivalId: {
        type: DataTypes.STRING,
        allowNull: true, // Puede que un kit no tenga rival definido aún
        references: {
            model: 'kits', // Nombre de la tabla
            key: 'id'
        }
    }
}, { timestamps: true });

// Definimos la relación en Sequelize
Kits.belongsTo(Kits, { as: 'rival', foreignKey: 'rivalId' });