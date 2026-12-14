// Crisp Bento micro-interaction curves & timing constants (seconds).
export const EASE_STREAM = [0.22, 1, 0.36, 1] as const;

export const BENTO_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.85,
};

export const RELAY_SEND = {
  /** Brief highlight window (seconds) after a drop is newly relayed into the feed. */
  highlightWindow: 1.4,
  /** Card arrival duration (seconds). */
  enterDuration: 0.24,
} as const;
