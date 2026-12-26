/**
 * One input abstraction fed by keyboard and touch, so game code never knows which is used.
 * "Pressed" values are edges: they stay set until something consumes them.
 */
export type Button = 'left' | 'right' | 'up' | 'down' | 'jump' | 'action' | 'pause';

export class InputSource {
  protected held = new Set<Button>();
  protected edges = new Set<Button>();

  isHeld(button: Button): boolean {
    return this.held.has(button);
  }

  press(button: Button): void {
    if (!this.held.has(button)) this.edges.add(button);
    this.held.add(button);
  }

  release(button: Button): void {
    this.held.delete(button);
  }

  consume(button: Button): boolean {
    return this.edges.delete(button);
  }

  clear(): void {
    this.held.clear();
    this.edges.clear();
  }

  clearEdges(): void {
    this.edges.clear();
  }
}

export class InputState {
  constructor(private sources: InputSource[]) {}

  private held(button: Button): boolean {
    return this.sources.some((s) => s.isHeld(button));
  }

  private consume(button: Button): boolean {
    // Consume from every source, not just the first that has it.
    return this.sources.map((s) => s.consume(button)).some(Boolean);
  }

  get moveX(): -1 | 0 | 1 {
    return ((this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0)) as -1 | 0 | 1;
  }

  get climbY(): -1 | 0 | 1 {
    return ((this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0)) as -1 | 0 | 1;
  }

  get jumpHeld(): boolean {
    return this.held('jump');
  }

  jumpPressed(): boolean {
    return this.consume('jump');
  }

  interactPressed(): boolean {
    return this.consume('action');
  }

  pausePressed(): boolean {
    return this.consume('pause');
  }

  clearEdges(): void {
    for (const s of this.sources) s.clearEdges();
  }
}
