import { Kits } from "../models/index.js";
import { logger } from "../utils/logger.js";

export const CreateKit = async (req, res) => {
    const { id, name, textColor, colors, angle, rivalId } = req.body;

    try {
        const newKit = await Kits.create({
            id,
            name,
            textColor,
            colors,
            angle,
            rivalId
        });

        logger.info(`[KIT] Nuevo kit creado: ${name}`);
        return res.status(201).json({ message: 'Kit de equipo creado exitosamente', data: newKit });
    } catch (error) {
        logger.error(`Error creating kit: ${error}`);
        return res.status(500).json({ message: 'Error interno al crear el kit' });
    }
}

export const GetKit = async (req, res) => {
    const { id } = req.params;
    try {
        const kit = await Kits.findByPk(id, {
            include: [{ model: Kits, as: 'rival' }]
        });

        if (!kit) {
            return res.status(404).json({ message: 'Kit no encontrado en el vestuario' });
        }
        return res.status(200).json(kit);
    } catch (error) {
        logger.error(`Error getting kit: ${error}`);
        return res.status(500).json({ message: 'Error al obtener el kit' });
    }
}

export const UpdateKit = async (req, res) => {
    const { id } = req.params;
    const updateData = req.body;

    try {
        const [updatedRows] = await Kits.update(updateData, {
            where: { id }
        });

        if (updatedRows === 0) {
            return res.status(404).json({ message: 'Kit no encontrado o sin cambios detectados' });
        }

        logger.info(`[KIT] Kit actualizado: ${id}`);
        return res.status(200).json({ message: 'Equipación actualizada correctamente' });
    } catch (error) {
        logger.error(`Error updating kit: ${error}`);
        return res.status(500).json({ message: 'Error al actualizar', error: error.message });
    }
}

export const DeleteKit = async (req, res) => {
    const { id } = req.params;
    try {
        const deletedCount = await Kits.destroy({ where: { id } });

        if (deletedCount === 0) {
            return res.status(404).json({ message: 'No se encontró el kit para eliminar' });
        }
        logger.info(`[KIT] Kit eliminado: ${id}`);
        return res.status(200).json({ message: 'Kit eliminado del sistema' });
    } catch (error) {
        logger.error(`Error deleting kit: ${error}`);
        return res.status(500).json({ message: 'Error al eliminar kit' });
    }
}

export const GetAllKits = async (req, res) => {
    try {
        const allKits = await Kits.findAll();
        return res.status(200).json(allKits);
    } catch (error) {
        logger.error(`Error getting all kits: ${error}`);
        return res.status(500).json({ message: 'Error al obtener el catálogo de kits' });
    }
}