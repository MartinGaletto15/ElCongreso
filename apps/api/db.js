import { Sequelize } from 'sequelize';

export const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './database/Politic.db', // O el de tu .env
    logging: false
});