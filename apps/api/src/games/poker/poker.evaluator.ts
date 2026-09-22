export type Suit = 'H' | 'D' | 'C' | 'S';
export type Card = { suit: Suit; value: number }; // 2-14

export function evaluateHand(cards: Card[]): { rank: string; score: number; description: string } {
  // stub full evaluator - in real would implement all ranks
  return { rank: 'HIGH_CARD', score: cards.reduce((s, c) => s + c.value, 0), description: 'High card' };
}

export function compareHands(a: Card[], b: Card[]): 1 | 0 | -1 {
  const sa = evaluateHand(a).score;
  const sb = evaluateHand(b).score;
  return sa > sb ? 1 : sa < sb ? -1 : 0;
}
