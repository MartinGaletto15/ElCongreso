import { Suggestions, Players } from "../models/index.js";
import { logger } from "../utils/logger.js";

export const CreateSuggestion = async (req, res) => {
    const { auth, suggestion } = req.body;

    try {
        const player = await Players.findByPk(auth);
        if (!player) {
            return res.status(403).json({ message: 'Solo los ciudadanos registrados pueden proponer leyes.' });
        }

        const newSuggestion = await Suggestions.create({
            auth,
            suggestion,
            status: 'pending'
        });

        logger.info(`[SUGGESTION] Nueva sugerencia de ${auth}`);
        return res.status(201).json({ message: 'Proyecto de ley enviado al Congreso.', data: newSuggestion });
    } catch (error) {
        logger.error(`Error al registrar sugerencia: ${error}`);
        return res.status(500).json({ message: 'Error al registrar la sugerencia.' });
    }
}

export const UpdateSuggestionStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    try {
        const [updatedRows] = await Suggestions.update(
            { status },
            { where: { id } }
        );

        if (updatedRows === 0) {
            return res.status(404).json({ message: 'Sugerencia no encontrada.' });
        }

        logger.info(`[SUGGESTION] Estado actualizado: ${id} -> ${status}`);
        return res.status(200).json({ message: 'Estado del proyecto actualizado.' });
    } catch (error) {
        logger.error(`Error al actualizar sugerencia: ${error}`);
        return res.status(500).json({ message: 'Error al actualizar el estado.' });
    }
}

export const GetAllSuggestions = async (req, res) => {
    try {
        const list = await Suggestions.findAll({
            include: [{ model: Players, attributes: ['username'] }]
        });
        return res.status(200).json(list);
    } catch (error) {
        logger.error(`Error al obtener sugerencias: ${error}`);
        return res.status(500).json({ message: 'Error al obtener los proyectos.' });
    }
}