export type Suit = 'H' | 'D' | 'C' | 'S';
export type Card = { suit: Suit; value: number }; // 2-14 (J=11,Q=12,K=13,A=14)

const RANK_NAMES = {
  ROYAL_FLUSH: 'Royal Flush',
  STRAIGHT_FLUSH: 'Straight Flush',
  FOUR_KIND: 'Four of a Kind',
  FULL_HOUSE: 'Full House',
  FLUSH: 'Flush',
  STRAIGHT: 'Straight',
  THREE_KIND: 'Three of a Kind',
  TWO_PAIR: 'Two Pair',
  ONE_PAIR: 'One Pair',
  HIGH_CARD: 'High Card',
} as const;

export function evaluateHand(cards: Card[]): { rank: string; score: number; description: string } {
  if (cards.length < 5) {
    // pad or error, but for basic use what we have
    cards = [...cards];
    while (cards.length < 5) cards.push({ suit: 'H', value: 2 });
  }
  const sorted = [...cards].sort((a, b) => b.value - a.value);
  const values = sorted.map(c => c.value);
  const suits = sorted.map(c => c.suit);

  const counts: Record<number, number> = {};
  values.forEach(v => counts[v] = (counts[v] || 0) + 1);
  const countVals = Object.values(counts).sort((a,b)=>b-a);

  const isFlush = suits.every(s => s === suits[0]);
  const isStraight = checkStraight(values);

  // royal flush
  if (isFlush && isStraight && sorted[0]?.value === 14 && sorted[4]?.value === 10) {
    return { rank: 'ROYAL_FLUSH', score: 9000000, description: RANK_NAMES.ROYAL_FLUSH };
  }
  if (isFlush && isStraight) {
    return { rank: 'STRAIGHT_FLUSH', score: 8000000 + (values[0] ?? 0)*100, description: RANK_NAMES.STRAIGHT_FLUSH };
  }
  if (countVals[0] === 4) {
    const quad = parseInt(Object.keys(counts).find(k=>counts[+k]===4)!);
    const kicker = Math.max(...values.filter(v=>v!==quad));
    return { rank: 'FOUR_KIND', score: 7000000 + quad*100 + kicker, description: RANK_NAMES.FOUR_KIND };
  }
  if (countVals[0] === 3 && countVals[1] === 2) {
    const three = parseInt(Object.keys(counts).find(k=>counts[+k]===3)!);
    const pair = parseInt(Object.keys(counts).find(k=>counts[+k]===2)!);
    return { rank: 'FULL_HOUSE', score: 6000000 + three*100 + pair, description: RANK_NAMES.FULL_HOUSE };
  }
  if (isFlush) {
    const high = values[0] ?? 0;
    return { rank: 'FLUSH', score: 5000000 + high*100, description: RANK_NAMES.FLUSH };
  }
  if (isStraight) {
    return { rank: 'STRAIGHT', score: 4000000 + (values[0] ?? 0)*100, description: RANK_NAMES.STRAIGHT };
  }
  if (countVals[0] === 3) {
    const three = parseInt(Object.keys(counts).find(k=>counts[+k]===3)!);
    const kickers = values.filter(v=>v!==three).slice(0,2);
    const kscore = (kickers[0] ?? 0)*10 + (kickers[1] ?? 0);
    return { rank: 'THREE_KIND', score: 3000000 + three*100 + kscore, description: RANK_NAMES.THREE_KIND };
  }
  if (countVals[0] === 2 && countVals[1] === 2) {
    const pairs = Object.keys(counts).filter(k=>counts[+k]===2).map(Number).sort((a,b)=>b-a);
    const kicker = Math.max(...values.filter(v => !pairs.includes(v)));
    return { rank: 'TWO_PAIR', score: 2000000 + (pairs[0] ?? 0)*1000 + (pairs[1] ?? 0)*10 + kicker, description: RANK_NAMES.TWO_PAIR };
  }
  if (countVals[0] === 2) {
    const pair = parseInt(Object.keys(counts).find(k=>counts[+k]===2)!);
    const kickers = values.filter(v=>v!==pair).slice(0,3);
    const kscore = (kickers[0] ?? 0)*100 + (kickers[1] ?? 0)*10 + (kickers[2] ?? 0);
    return { rank: 'ONE_PAIR', score: 1000000 + pair*1000 + kscore, description: RANK_NAMES.ONE_PAIR };
  }
  // high card
  const highScore = values.slice(0,5).reduce((s,v,i) => s + v * Math.pow(10,4-i), 0);
  return { rank: 'HIGH_CARD', score: highScore, description: RANK_NAMES.HIGH_CARD };
}

function checkStraight(vals: number[]): boolean {
  const uniq = Array.from(new Set(vals)).sort((a,b)=>b-a);
  if (uniq.length < 5) return false;
  for (let i=0; i<=uniq.length-5; i++) {
    let seq = true;
    for (let j=1; j<5; j++) {
      if ((uniq[i+j-1] ?? -1) -1 !== uniq[i+j]) { seq=false; break; }
    }
    if (seq) return true;
  }
  // wheel A-5
  if (uniq.includes(14) && uniq.includes(5) && uniq.includes(4) && uniq.includes(3) && uniq.includes(2)) return true;
  return false;
}

export function compareHands(a: Card[], b: Card[]): 1 | 0 | -1 {
  const ha = evaluateHand(a);
  const hb = evaluateHand(b);
  if (ha.score > hb.score) return 1;
  if (ha.score < hb.score) return -1;
  return 0;
}
