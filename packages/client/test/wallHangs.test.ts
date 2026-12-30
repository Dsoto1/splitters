// DYERS-TOOLS E: Hang on walls in the prop tool (editor/wallHangs.ts): the tick, the click, the drag, and all that isn't a wall.
import { describe, expect, it, vi } from 'vitest';
import { EditHistory, newMapDocument, type EditCommand, type WorldBox } from '@tiletrigger/shared';

vi.mock('virtual:map-index', () => ({ default: [] }));
const { WallHangs } = await import('../src/editor/wallHangs.ts');

const WALL: WorldBox = { min: [-6, 1, 0], max: [6, 5, 0.5], kind: 'wall', sourceId: 'wall' };
const eye = { x: 0, y: 3, z: -10 };
const ray = (x: number, y: number) => { const l = Math.hypot(x, y - 3, 10); return { origin: eye, dir: { x: x / l, y: (y - 3) / l, z: 10 / l } }; };
function tool(model = 'kit.wall.banner', hang = true) {
  const history = new EditHistory(newMapDocument('hang', new Date(0)));
  const app = {
    get doc() { return history.doc; },
    tool: { kind: 'prop', model } as { kind: string; model?: string }, ray: ray(-3, 3), looking: null, propYaw: 0, shownGround: null,
    propOpts: { hang, next: vi.fn(() => ({ yaw: 0, scale: 1 })), placed: vi.fn() },
    placing: { surfaceBoxes: () => [WALL], here: (_: string, work: () => unknown) => work() },
    hover: { entityGhost: () => null },
    freePlacing: () => false, snapStep: (v: number) => v, toolName: () => 'Wall Banner',
    toast: vi.fn(), setSelection: vi.fn(), run: vi.fn((label: string, c: EditCommand) => (history.execute(label, c), true)),
  };
  return { app, history, hangs: new WallHangs(app as never), hung: () => history.doc.entities.filter((e) => e.kind === 'prop') };
}

describe('Hang on walls', () => {
  it('a click hangs one, at the height pointed at', () => {
    const t = tool();
    expect([t.hangs.start(), t.hung().length]).toEqual([true, 0]);
    t.hangs.end();
    expect(t.app.run.mock.calls[0]![0]).toBe('Hang Wall Banner');
    expect(t.hung()).toMatchObject([{ model: 'kit.wall.banner', position: [-3, 1.75, expect.any(Number)] }]);
  });

  it('a drag hangs a row in one undo step, and says where it stopped', () => {
    const t = tool();
    t.hangs.start();
    t.app.ray = ray(30, 3);
    expect(t.hangs.ghost()!.entities.length).toBeGreaterThan(4);
    expect(t.hangs.says()).toMatch(/a row of \d pieces · the wall ends there/);
    const n = t.hangs.ghost()!.entities.length;
    t.hangs.end();
    expect(t.hung()).toHaveLength(n);
    expect(new Set(t.hung().map((e) => e.id)).size).toBe(n);
    expect(t.app.toast).toHaveBeenCalledWith(`Hung ${n}: the wall ends there`);
    t.history.undo();
    expect(t.hung()).toHaveLength(0);
  });

  it('with the tick off, off a wall, and for what is no wall piece, placing is as ever', () => {
    expect(tool('kit.wall.banner', false).hangs.start()).toBe(false);
    const jar = tool('kit.vessel.urn');
    expect([jar.hangs.start(), jar.hangs.ghost(), jar.hangs.says()]).toEqual([false, null, expect.stringContaining('no wall piece')]);
    const off = tool();
    off.app.ray = ray(0, 30);
    expect([off.hangs.start(), off.hangs.ghost()]).toEqual([false, null]);
  });

  it('another tool taken up in between hangs nothing', () => {
    const t = tool();
    t.hangs.start();
    t.app.tool = { kind: 'select' };
    t.hangs.end();
    expect(t.app.run).not.toHaveBeenCalled();
  });
});
