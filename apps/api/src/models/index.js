import { sequelize } from "../../db.js";
import { Players } from "./Players.js";
import { Users } from "./Users.js";
import { Bans } from "./Bans.js";
import { Suggestions } from "./Suggestions.js";
import { Kits } from "./Kits.js";

// Vínculo Usuario Web <-> Jugador de Haxball
Players.hasOne(Users, { foreignKey: 'auth' });
Users.belongsTo(Players, { foreignKey: 'auth' });

// Gestión de Kits (Kits)
// Un Usuario Web es el creador del Kit
Users.hasMany(Kits, { foreignKey: 'idUser' });
Kits.belongsTo(Users, { foreignKey: 'idUser' });

// Bans y Suggestions
// Estas siguen ligadas al historial del Jugador (su identidad en el juego)
Players.hasMany(Bans, { foreignKey: 'auth' });
Bans.belongsTo(Players, { foreignKey: 'auth' });
Bans.belongsTo(Players, { foreignKey: 'authAdmin', as: 'admin' });

Players.hasMany(Suggestions, { foreignKey: 'auth' });
Suggestions.belongsTo(Players, { foreignKey: 'auth' });

export { sequelize, Players, Users, Bans, Suggestions, Kits };