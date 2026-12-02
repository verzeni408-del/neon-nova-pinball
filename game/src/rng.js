// Seeded RNG (SplitMix64) so screenshot scenes replay exactly.
// One stream per system: layout draws never reshuffle shot draws.

export class SplitMix64 {
  constructor(seed) {
    this.state = BigInt(seed >>> 0) & 0xffffffffffffffffn;
  }
  nextU64() {
    this.state = (this.state + 0x9e3779b97f4a7c15n) & 0xffffffffffffffffn;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & 0xffffffffffffffffn;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & 0xffffffffffffffffn;
    return z ^ (z >> 31n);
  }
  /** Float in [0, 1). */
  next() {
    return Number(this.nextU64() >> 11n) / 9007199254740992;
  }
  /** Integer in [0, n). */
  below(n) {
    return Math.floor(this.next() * n);
  }
  /** Float in [min, max). */
  range(min, max) {
    return min + this.next() * (max - min);
  }
  pick(list) {
    return list[this.below(list.length)];
  }
}
