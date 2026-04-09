import { logger } from "./logger.js";

/**
 * Utilidad para interactuar con Webhooks de Discord.
 */
export class WebhookManager {
    constructor() {
        this.url = process.env.DISCORD_WEBHOOK_URL;
    }

    /**
     * Envía un mensaje simple o un embed.
     */
    async sendMessage(content) {
        if (!this.url) return;

        try {
            const response = await fetch(this.url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(typeof content === "string" ? { content } : content)
            });

            if (!response.ok) {
                logger.error(`[Webhook] Error al enviar mensaje: ${response.statusText}`);
            }
        } catch (error) {
            logger.error(`[Webhook] Error de red: ${error.message}`);
        }
    }

    async sendFile(fileBuffer, fileName, message = "") {
        if (!this.url) {
            logger.warn("[Webhook] No se ha configurado DISCORD_WEBHOOK_URL en el .env");
            return;
        }

        try {
            const formData = new FormData();

            const blob = new Blob([fileBuffer], { type: "application/octet-stream" });
            formData.append("file", blob, fileName);

            if (message) {
                formData.append("payload_json", JSON.stringify({ content: message }));
            }

            const response = await fetch(this.url, {
                method: "POST",
                body: formData
            });

            if (response.ok) {
                logger.info(`[Webhook] Archivo ${fileName} enviado correctamente.`);
            } else {
                const errorText = await response.text();
                logger.error(`[Webhook] Error al enviar archivo: ${response.status} - ${errorText}`);
            }
        } catch (error) {
            logger.error(`[Webhook] Error fatal al enviar archivo: ${error.message}`);
        }
    }
}

export const webhook = new WebhookManager();
