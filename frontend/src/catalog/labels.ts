export const CARD_TYPES: Record<string, string> = {
  Monster: "Monstro",
  Spell: "Magia",
  Trap: "Armadilha",
};

export const PROPERTIES: Record<string, string> = {
  Normal: "Normal",
  Continuous: "Contínua",
  Equip: "de Equipamento",
  Field: "de Campo",
  "Quick-Play": "Rápida",
  Ritual: "de Ritual",
  Counter: "de Resposta",
};

export const ATTRIBUTES: Record<string, string> = {
  DARK: "TREVAS",
  LIGHT: "LUZ",
  EARTH: "TERRA",
  WATER: "ÁGUA",
  FIRE: "FOGO",
  WIND: "VENTO",
  DIVINE: "DIVINO",
};

export const RACES: Record<string, string> = {
  Aqua: "Aqua",
  Beast: "Besta",
  "Beast-Warrior": "Besta-Guerreira",
  Dinosaur: "Dinossauro",
  "Divine-Beast": "Besta Divina",
  Dragon: "Dragão",
  Fairy: "Fada",
  Fiend: "Demônio",
  Fish: "Peixe",
  Illusion: "Ilusão",
  Insect: "Inseto",
  Machine: "Máquina",
  Plant: "Planta",
  Psychic: "Psíquico",
  Pyro: "Piro",
  Reptile: "Réptil",
  Rock: "Rocha",
  "Sea Serpent": "Serpente Marinha",
  Spellcaster: "Mago",
  Thunder: "Trovão",
  Warrior: "Guerreiro",
  "Winged Beast": "Besta Alada",
  Wyrm: "Wyrm",
  Zombie: "Zumbi",
};

export const MONSTER_TYPES: Record<string, string> = {
  Normal: "Normal",
  Effect: "Efeito",
  Fusion: "Fusão",
  Ritual: "Ritual",
  Synchro: "Sincro",
  Xyz: "Xyz",
  Pendulum: "Pêndulo",
  Tuner: "Regulador",
  Flip: "Virar",
  Gemini: "Gêmeos",
  Spirit: "Espírito",
  Toon: "Toon",
  Union: "União",
  Token: "Ficha",
};

export const RARITIES: Record<string, string> = {
  common: "Comum",
  rare: "Rara",
  super_rare: "Super Rara",
  ultra_rare: "Ultra Rara",
};

export const BANLIST: Record<string, string> = {
  forbidden: "Proibida",
  limited: "Limitada",
  semi_limited: "Semilimitada",
};

export function label(table: Record<string, string>, value: string | undefined): string {
  return value === undefined ? "" : (table[value] ?? value);
}
