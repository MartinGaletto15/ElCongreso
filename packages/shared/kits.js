/**
 * Catálogo base de equipaciones.
 *
 * Es la única fuente de verdad: la API lo usa para poblar la tabla `kits`
 * y el bot solo lo utiliza como respaldo si la API no está disponible.
 * Los colores se guardan como enteros 0xRRGGBB, igual que espera Haxball.
 */
export const DEFAULT_KITS = [
    // Bloque progresista / izquierda
    {
        id: "fit",
        name: "Frente de Izquierda (FIT)",
        side: "left",
        angle: 75,
        textColor: 0xFFFFFF,
        colors: [0xE6413D, 0x000000, 0xE6413D],
        rivalId: "lla"
    },
    {
        id: "fp",
        name: "Fuerza Patria (FP)",
        side: "left",
        angle: 0,
        textColor: 0x000000,
        colors: [0x75BEEB],
        rivalId: "pro"
    },
    {
        id: "psoe",
        name: "PSOE (España)",
        side: "left",
        angle: 90,
        textColor: 0xFFFFFF,
        colors: [0xEF3124],
        rivalId: "vox"
    },
    {
        id: "dem",
        name: "Democratic Party (USA)",
        side: "left",
        angle: 90,
        textColor: 0xFFFFFF,
        colors: [0x00AEF3, 0x003366],
        rivalId: "gop"
    },

    // Bloque liberal / conservador
    {
        id: "lla",
        name: "La Libertad Avanza (LLA)",
        side: "right",
        angle: 0,
        textColor: 0xFFFFFF,
        colors: [0x6A0DAD],
        rivalId: "fit"
    },
    {
        id: "pro",
        name: "Propuesta Republicana (PRO)",
        side: "right",
        angle: 60,
        textColor: 0x000000,
        colors: [0xEDDD00],
        rivalId: "fp"
    },
    {
        id: "vox",
        name: "VOX (España)",
        side: "right",
        angle: 0,
        textColor: 0xFFFFFF,
        colors: [0x63BE21],
        rivalId: "psoe"
    },
    {
        id: "gop",
        name: "Republican Party (GOP)",
        side: "right",
        angle: 90,
        textColor: 0xFFFFFF,
        colors: [0xD70100, 0x1304B7],
        rivalId: "dem"
    }
];
