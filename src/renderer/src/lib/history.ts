export class History<T> {
  private past: T[] = []
  private future: T[] = []
  private last = 0
  constructor(
    private limit = 100,
    private mergeMs = 600
  ) {}

  push(prev: T, now = Date.now()): void {
    if (now - this.last > this.mergeMs || !this.past.length) {
      this.past.push(prev)
      if (this.past.length > this.limit) this.past.shift()
    }
    this.last = now
    this.future = []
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
