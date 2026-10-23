function requiredEnv(name) {
    const value = process.env[name]?.trim();

    if (!value) {
        throw new Error(
            `Falta la variable de entorno ${name}. ` +
            'Crea un archivo .env en la raíz del proyecto (puedes basarte en .env.example) y defínela.'
        );
    }

    return value;
}

export const roomConfig = {
    roomName: "🏛️ El Congreso | 3v3 Gana sigue | !help !me 🏛️",
    playerName: "Bot-Presidente",
    maxPlayers: 15,
    public: true,
    noPlayer: true,

    // El token NUNCA debe estar en el código: se inyecta desde el entorno (.env, no versionado).
    token: requiredEnv('HAXBALL_TOKEN'),
    playerLimitForTeam: 3,
    goals: 3,
    timeLimit: 3,
    AFK_THRESHOLD: 15,
    WARN_THRESHOLD: 10
};