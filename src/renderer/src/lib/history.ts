export class History<T> {
  private past: T[] = []
  private future: T[] = []
  private last = 0
  constructor(
    private limit = 100,
    private mergeMs = 600,
    /** A long run of typing still breaks into steps this far apart. */
    private spanMs = 4000
  ) {}
  private began = 0

  /** Remembers `prev`. Quick edits merge into one step, unless `step` asks for its own. */
  push(prev: T, now = Date.now(), step = false): void {
    if (step || now - this.last > this.mergeMs || now - this.began > this.spanMs || !this.past.length) {
      this.past.push(prev)
      this.began = now
      if (this.past.length > this.limit) this.past.shift()
    }
    this.last = step ? 0 : now
    this.future = []
  }
  /** What comes next is a step of its own, however soon. */
  cut(): void {
    this.last = 0
  }
  undo(current: T): T | null {
    const p = this.past.pop()
    if (p === undefined) return null
    this.future.push(current)
    this.last = 0
    return p
  }
  redo(current: T): T | null {
    const n = this.future.pop()
    if (n === undefined) return null
    this.past.push(current)
    this.last = 0
    return n
  }
  clear(): void {
    this.past = []
    this.future = []
    this.last = 0
  }
  get canUndo(): boolean {
    return this.past.length > 0
  }
  get canRedo(): boolean {
    return this.future.length > 0
  }
}
