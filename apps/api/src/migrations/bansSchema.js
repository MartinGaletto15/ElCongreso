import { sequelize } from "../../db.js";
import { logger } from "../utils/logger.js";

/**
 * Migración puntual para bases creadas antes de que Bans tuviera id/historial.
 * SQLite no permite agregar una PK con ALTER TABLE, así que se reconstruye la
 * tabla conservando las filas existentes.
 */
export const migrateLegacyBansSchema = async () => {
    const [columns] = await sequelize.query("PRAGMA table_info('bans')");
    if (columns.length === 0) return; // La tabla se creará con sequelize.sync.

    const columnNames = new Set(columns.map(column => column.name));

    if (!columnNames.has('id')) {
        logger.info('[DB] Migrando tabla de bans al esquema con historial...');

        await sequelize.query('PRAGMA foreign_keys = OFF');
        try {
            await sequelize.transaction(async (transaction) => {
                await sequelize.query('ALTER TABLE "bans" RENAME TO "bans_legacy"', { transaction });
                await sequelize.query(`
                    CREATE TABLE "bans" (
                        "id" INTEGER PRIMARY KEY AUTOINCREMENT,
                        "auth" VARCHAR(255) NOT NULL,
                        "authAdmin" VARCHAR(255) NOT NULL REFERENCES "players" ("auth"),
                        "reason" VARCHAR(255) NOT NULL,
                        "expiresAt" DATETIME NOT NULL,
                        "typeof" TEXT NOT NULL,
                        "revokedAt" DATETIME,
                        "createdAt" DATETIME NOT NULL,
                        "updatedAt" DATETIME NOT NULL
                    )
                `, { transaction });
                await sequelize.query(`
                    INSERT INTO "bans"
                        ("auth", "authAdmin", "reason", "expiresAt", "typeof", "revokedAt", "createdAt", "updatedAt")
                    SELECT "auth", "authAdmin", "reason", "expiresAt", "typeof", NULL, "createdAt", "updatedAt"
                    FROM "bans_legacy"
                `, { transaction });
                await sequelize.query('DROP TABLE "bans_legacy"', { transaction });
                await sequelize.query('CREATE INDEX IF NOT EXISTS "bans_auth" ON "bans" ("auth")', { transaction });
                await sequelize.query('CREATE INDEX IF NOT EXISTS "bans_auth_expires_at" ON "bans" ("auth", "expiresAt")', { transaction });
            });
        } finally {
            await sequelize.query('PRAGMA foreign_keys = ON');
        }

        logger.info('[DB] Tabla de bans migrada correctamente.');
        return;
    }

    if (!columnNames.has('revokedAt')) {
        await sequelize.query('ALTER TABLE "bans" ADD COLUMN "revokedAt" DATETIME');
        logger.info('[DB] Columna revokedAt agregada a bans.');
    }
};
