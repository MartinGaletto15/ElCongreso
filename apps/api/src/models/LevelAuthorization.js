import { DataTypes } from "sequelize";

// 1. Creamos un objeto JS simple para usar en los "if" del bot (Lógica)
export const Roles = {
    USER: "User",
    VIP: "VIP",
    ADMIN: "Admin",
    OWNER: "Owner"
};

// 2. Definimos el tipo de dato para Sequelize (Almacenamiento)
export const LevelAuthorization = DataTypes.ENUM(
    Roles.USER,
    Roles.VIP,
    Roles.ADMIN,
    Roles.OWNER
);