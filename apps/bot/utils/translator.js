// src/utils/translator.js
import { logger } from '../logs/logger.js';
import messages from './messages.json' with { type: 'json' };

export const t = (path, params = {}) => {
    // Navega el JSON (ej: "MODERATION.SPAM_WARNING")
    const template = path.split('.').reduce((obj, key) => obj?.[key], messages);

    if (!template) {
        logger.warn(`[I18N] Key not found: ${path}`);
        return path;
    }

    // Reemplaza {{variable}} por el valor en params
    return template.replace(/{{(\w+)}}/g, (match, key) => {
        if (params[key] === undefined) {
            logger.warn(`[I18N] Missing param "${key}" for ${path}`);
            return match;
        }
        return params[key];
    });

};