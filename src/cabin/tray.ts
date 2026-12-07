/** The tray folded down from the seat ahead, and what is on it. */
import { CylinderGeometry, DoubleSide, Group, Vector3 } from 'three';
import type { CanvasTexture } from 'three';
import type { SceneState } from '../types.ts';
import { colorTexture, createCanvas, withStops } from './canvas.ts';
import type { Random } from './canvas.ts';
import { createDrink, DRINK_LIGHT } from './drink.ts';
import { float } from './glsl.ts';
import type { Kit } from './kit.ts';
import { SEAT, TRAY, TRAY_Y } from './layout.ts';
import { createNotebook } from './notebook.ts';
import type { Plastics } from './seat.ts';
import { addMesh, roundedBox, slab, surfaceGrid } from './shapes.ts';

/** Along the tray (Z), and from its near edge to its far one (X). */
const LENGTH = TRAY.z1 - TRAY.z0;
const DEPTH = TRAY.x1 - TRAY.x0;

/** Where the drink and the notebook are on the tray, and the notebook's turn. */
interface Arrangement {
  drink: { x: number; z: number };
  notebook: { x: number; z: number };
  turn: number;
}

const DESKTOP: Arrangement = {
  drink: { x: 0.56, z: 0.312 },
  notebook: { x: 0.505, z: 0.165 },
  turn: -0.12,
};
const PHONE: Arrangement = {
  drink: { x: 0.425, z: 0.3 },
  notebook: { x: 0.52, z: 0.18 },
  turn: -0.12,
};

/** The top of the tray, with the shadows of the things on it. The top of the canvas is the far edge. */
class TrayTop {
  readonly texture: CanvasTexture;
  private readonly g = createCanvas(1024, 768);
  /** Pixels in a meter. */
  private readonly scaleX = 1024 / LENGTH;
  private readonly scaleY = 768 / DEPTH;

  constructor(private readonly random: Random) {
    this.texture = colorTexture(this.g);
  }

  paint({ drink, notebook, turn }: Arrangement): void {
    this.paintPlastic();
    // the drink's long soft shadow away from the window, and a dark one where it stands
    this.shadow(drink.x - 0.012, drink.z - 0.035, 0.042, 0.075, 0.5);
    this.shadow(drink.x, drink.z, 0.046, 0.046, 0.8);
    this.notebookShadow(notebook, turn);
    this.texture.needsUpdate = true;
  }

  private moveTo(x: number, z: number): void {
    this.g.translate((z - TRAY.z0) * this.scaleX, (TRAY.x1 - x) * this.scaleY);
  }

  private paintPlastic(): void {
    const { g, random } = this;
    const { width, height } = g.canvas;
    g.fillStyle = '#b9aa98';
    g.fillRect(0, 0, width, height);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = random() < 0.5 ? 'rgba(255,250,240,.05)' : 'rgba(40,28,20,.05)';
      g.fillRect(random() * width, random() * height, 2, 2);
    }
    // the groove round the edge
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(40,28,22,.42)';
    this.outline(38, 46);
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(255,246,228,.5)';
    this.outline(42.5, 43);
    // the seat's shade on the far edge
    g.fillStyle = withStops(g.createLinearGradient(0, 0, 0, height), [
      [0, 'rgba(30,20,20,.55)'],
      [0.12, 'rgba(30,20,20,.14)'],
      [0.3, 'rgba(30,20,20,0)'],
    ]);
    g.fillRect(0, 0, width, height);
  }

  private outline(margin: number, radius: number): void {
    const { g } = this;
    const { width, height } = g.canvas;
    g.beginPath();
    g.roundRect(margin, margin, width - 2 * margin, height - 2 * margin, radius);
    g.stroke();
  }

  /** A soft oval, `rx` by `rz` meters. */
  private shadow(x: number, z: number, rx: number, rz: number, alpha: number): void {
    const { g } = this;
    g.save();
    this.moveTo(x, z);
    g.scale(rz * this.scaleX, rx * this.scaleY);
    g.fillStyle = withStops(g.createRadialGradient(0, 0, 0, 0, 0, 1), [
      [0, `rgba(28,18,18,${alpha})`],
      [0.55, `rgba(28,18,18,${alpha * 0.62})`],
      [1, 'rgba(28,18,18,0)'],
    ]);
    g.beginPath();
    g.arc(0, 0, 1, 0, 7);
    g.fill();
    g.restore();
  }

  private notebookShadow({ x, z }: Arrangement['notebook'], turn: number): void {
    const { g } = this;
    g.save();
    this.moveTo(x, z);
    g.scale(this.scaleX, this.scaleY);
    g.rotate(turn);
    g.filter = 'blur(9px)';
    g.fillStyle = 'rgba(28,18,18,.66)';
    g.fillRect(-0.125, -0.078, 0.237, 0.166);
    g.restore();
  }
}

const CORNER = 0.026;
const EDGE = 0.0055;

const TOP_PAINT = /* glsl */ `
  n = vec3(0., 1., 0.);
  vec2 tq = abs(vU - .5) * vec2(${float(LENGTH)}, ${float(DEPTH)});
  vec2 th = vec2(${float(LENGTH / 2 - EDGE)}, ${float(DEPTH / 2 - EDGE)}) - ${float(CORNER)};
  if (length(max(tq - th, 0.)) > ${float(CORNER)}) discard;
`;

function addPlate(kit: Kit, tray: Group, map: CanvasTexture): void {
  const plastic = kit.surface({
    color: '#b3a493',
    detail: kit.speckle,
    detailScale: 10,
    detailAmount: 0.06,
    shine: 0.4,
    rim: 0.12,
  });
  const plate = slab({ w: LENGTH, h: DEPTH, d: 0.015, radius: 0.03, bevel: 0.005 });
  plate.rotateX(-Math.PI / 2);
  plate.rotateY(-Math.PI / 2);
  addMesh(tray, plate, plastic, [
    (TRAY.x0 + TRAY.x1) / 2,
    TRAY_Y - 0.0078,
    (TRAY.z0 + TRAY.z1) / 2,
  ]);

  const top = surfaceGrid(1, 1, (u, v, point) => {
    point.set(TRAY.x0 + v * DEPTH, TRAY_Y, TRAY.z0 + u * LENGTH);
  });
  const painted = kit.surface({
    map,
    color: '#fff',
    side: DoubleSide,
    shine: 0.5,
    roughness: 0.35,
    paint: TOP_PAINT,
    light: DRINK_LIGHT,
  });
  addMesh(tray, top, painted, [0, 0.0003, 0]);
}

/** The arms that hold the tray up, from a hinge low on the seat. */
function addArms(tray: Group, { shell, dark }: Plastics): void {
  for (const z of [TRAY.z1 + 0.006, TRAY.z0 - 0.006]) {
    const hinge = new Vector3(SEAT.x + 0.028, TRAY_Y - 0.155, z);
    const end = new Vector3(SEAT.x - 0.2, TRAY_Y - 0.014, z);
    const bar = roundedBox(hinge.distanceTo(end) + 0.02, 0.016, 0.008, 0.0039);
    const arm = addMesh(tray, bar, dark, [(hinge.x + end.x) / 2, (hinge.y + end.y) / 2, z]);
    arm.rotation.z = Math.atan2(end.y - hinge.y, end.x - hinge.x) + Math.PI;
    const pivot = new CylinderGeometry(0.011, 0.011, 0.012, 24);
    addMesh(tray, pivot, shell, [end.x, end.y + 0.004, z]).rotation.x = Math.PI / 2;
  }
}

export interface TrayFrame {
  time: number;
  dt: number;
  reduced: boolean;
}

export interface Tray {
  /** `narrow` is 0 on a desktop and 1 on a phone; `phone` uses the arrangement for a tall picture. */
  resize(narrow: number, phone: boolean): void;
  update(s: SceneState, frame: TrayFrame): void;
  /** Shakes it; 1 is a landing. */
  jolt(strength: number): void;
  /** Stops all motion. */
  settle(): void;
}

export function createTray(kit: Kit, plastics: Plastics): Tray {
  const tray = new Group();
  kit.scene.add(tray);
  const top = new TrayTop(kit.random);
  addPlate(kit, tray, top.texture);
  addArms(tray, plastics);
  const notebook = createNotebook(kit);
  tray.add(notebook);
  const drink = createDrink(kit);
  tray.add(drink.group);
  let shake = 0;

  function arrange(arrangement: Arrangement): void {
    drink.group.position.set(arrangement.drink.x, TRAY_Y + 0.0006, arrangement.drink.z);
    kit.uniforms.uGlass.value.copy(drink.group.position).add(tray.position);
    notebook.position.set(arrangement.notebook.x, TRAY_Y, arrangement.notebook.z);
    notebook.rotation.y = arrangement.turn;
    top.paint(arrangement);
  }

  arrange(DESKTOP);

  return {
    resize(narrow, phone) {
      tray.position.x = -0.07 * narrow * narrow;
      tray.position.z = 0.045 * narrow * narrow;
      arrange(phone ? PHONE : DESKTOP);
    },
    update(s, frame) {
      const { time, reduced } = frame;
      shake *= Math.exp(-frame.dt * 3.2);
      drink.update(s, frame, shake);
      const rattle = s.turb * Math.sin(time * 31) * 0.0004 + shake * Math.sin(time * 40) * 0.0012;
      tray.position.y = reduced ? 0 : rattle;
    },
    jolt(strength) {
      shake = strength;
    },
    settle() {
      shake = 0;
      drink.settle();
    },
  };
}
