// Measure only consecutive rendered frames. A slow download, a single dropped
// frame or time spent off screen shouldn't reduce the resolution of a scene.
export class FrameBudget {
  private static readonly scales = [1, .82, .66];
  private tier = 0;
  private last = 0;
  private frames = 0;
  private late = 0;
  private steady = 0;

  get scale() { return FrameBudget.scales[this.tier]; }

  reset() {
    this.frames = this.late = this.steady = this.last = 0;
  }

  restart() {
    this.tier = 0;
    this.reset();
  }

  sample(now: number) {
    const elapsed = now - this.last;
    if (!this.last || elapsed <= 0 || elapsed > 180) {
      this.reset();
      this.last = now;
      return false;
    }
    this.last = now;
    if (elapsed > 23) this.late++;
    if (++this.frames < 12) return false;
    // Back off quickly on sustained misses, recover one step after 3s at 60 Hz.
    this.steady = this.late <= 1 ? this.steady + 1 : 0;
    const previous = this.tier;
    if (this.late >= 5) this.tier = Math.min(2, this.tier + 1);
    if (this.steady >= 15 && this.tier > 0) this.tier--;
    this.frames = this.late = 0;
    if (previous === this.tier) return false;
    this.reset();
    return true;
  }
}
