export const kits = {
    // BLOQUE ROJO: Izquierda / Progresismo (Equipo 1)
    izquierda: [
        {
            id: "fit",
            name: "Frente de Izquierda (FIT)",
            angle: 75,
            textColor: 0xFFFFFF,
            colors: [0xE6413D, 0x000000, 0xE6413D],
            rival: "lla"
        },
        {
            id: "fp",
            name: "Fuerza Patria (FP)",
            angle: 0,
            textColor: 0x000000,
            colors: [0x75BEEB],
            rival: "pro"
        },
        {
            id: "psoe",
            name: "PSOE (España)",
            angle: 90,
            textColor: 0xFFFFFF,
            colors: [0xEF3124],
            rival: "vox"
        },
        {
            id: "dem",
            name: "Democratic Party (USA)",
            angle: 90,
            textColor: 0xFFFFFF,
            colors: [0x00AEF3, 0x003366],
            rival: "gop"
        }
    ],

    // BLOQUE AZUL: Derecha / Liberalismo / Conservadurismo (Equipo 2)
    derecha: [
        {
            id: "lla",
            name: "La Libertad Avanza (LLA)",
            angle: 0,
            textColor: 0xFFFFFF,
            colors: [0x6A0DAD],
            rival: "fit"
        },
        {
            id: "pro",
            name: "Propuesta Republicana (PRO)",
            angle: 60,
            textColor: 0x000000,
            colors: [0xEDDD00],
            rival: "fp"
        },
        {
            id: "vox",
            name: "VOX (España)",
            angle: 0,
            textColor: 0xFFFFFF,
            colors: [0x63BE21],
            rival: "psoe"
        },
        {
            id: "gop",
            name: "Republican Party (GOP)",
            angle: 90,
            textColor: 0xFFFFFF,
            colors: [0xD70100, 0x1304B7],
            rival: "dem"
        }
    ]
};