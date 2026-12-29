// Configuração centralizada da campanha de lançamento e metas do Skuffle.
// Alterar aqui atualiza contador e regras de exibição em todo o app.
export const TOURNAMENT_GOAL_TARGET = 1000;

// Mínimo de manobras de consistência aprovadas na semana para entrar no ranking semanal de consistência.
export const WEEKLY_CONSISTENCY_MIN_TRICKS = 3;

export const SKUFFLE_PUBLIC_URL = 'skuffle.com.br';

// Tabela espelho da chance de defesa sem comprovação por nível na Batalha de Deck (fonte oficial no backend).
export const UNPROVEN_DEFENSE_CHANCE_BY_LEVEL: Record<number, number> = {
  1: 9,
  2: 8,
  3: 7,
  4: 6,
  5: 5,
  6: 4,
  7: 2,
  8: 1,
  9: 0.5,
  10: 0.1,
};
