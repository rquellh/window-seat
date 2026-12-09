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
import { COVER, createNotebook } from './notebook.ts';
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
  drink: { x: 0.485, z: 0.282 },
  notebook: { x: 0.53, z: 0.138 },
  turn: -0.12,
};
const PHONE: Arrangement = {
  drink: { x: 0.425, z: 0.268 },
  notebook: { x: 0.54, z: 0.14 },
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
    this.outline(38);
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(255,246,228,.5)';
    this.outline(42.5);
    // the seat's shade on the far edge
    g.fillStyle = withStops(g.createLinearGradient(0, 0, 0, height), [
      [0, 'rgba(30,20,20,.55)'],
      [0.12, 'rgba(30,20,20,.14)'],
      [0.3, 'rgba(30,20,20,0)'],
    ]);
    g.fillRect(0, 0, width, height);
  }

  private outline(margin: number): void {
    const { g } = this;
    const { width, height } = g.canvas;
    g.beginPath();
    g.roundRect(margin, margin, width - 2 * margin, height - 2 * margin, 45);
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

  /** Soft all round where the cover meets the tray, and a little longer on the side away from the window. */
  private notebookShadow({ x, z }: Arrangement['notebook'], turn: number): void {
    const { g } = this;
    const layers = 12;
    g.save();
    this.moveTo(x, z);
    g.scale(this.scaleX, this.scaleY);
    g.rotate(-turn); // the canvas is a mirror image of the tray
    g.fillStyle = 'rgba(28,18,18,.09)';
    for (let i = 0; i < layers; i++) {
      const spread = 0.009 * (i / (layers - 1));
      const width = COVER.w + 2 * spread;
      const height = COVER.h + 2 * spread;
      g.beginPath();
      g.roundRect(-width / 2 - spread * 0.7, -height / 2, width, height, COVER.radius + spread);
      g.fill();
    }
    g.restore();
  }
}

const EDGE = 0.0055;
const CORNER = TRAY.radius - EDGE;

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
  const plate = slab({ w: LENGTH, h: DEPTH, d: 0.015, radius: TRAY.radius, bevel: 0.005 });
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

/** Where the arms hold the tray, at its sides, and where they turn on the sides of the seat. */
const HELD = new Vector3(TRAY.x1 - 0.03, TRAY_Y - 0.0085, (TRAY.z1 - TRAY.z0) / 2);
const HINGE = new Vector3(SEAT.x + 0.068, TRAY_Y - 0.091, 0.213);

/** The two slim arms that hold the tray up. Swung down, they would stow it upright in its hollow. */
function addArms(tray: Group, { shell }: Plastics): void {
  const x = HELD.x - HINGE.x;
  const y = HELD.y - HINGE.y;
  const bar = roundedBox(Math.hypot(x, y) + 0.014, 0.014, 0.007, 0.0034);
  bar.rotateZ(Math.atan2(y, x));
  const pinLength = HINGE.z - HELD.z + 0.004;
  const pin = new CylinderGeometry(0.0045, 0.0045, pinLength, 20);
  pin.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const z = SEAT.z + side * HINGE.z;
    addMesh(tray, bar, shell, [HINGE.x + x / 2, HINGE.y + y / 2, z]);
    const pinZ = SEAT.z + side * (HINGE.z - pinLength / 2);
    addMesh(tray, pin, shell, [HELD.x, HELD.y, pinZ]);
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
      tray.position.z = 0.08 * narrow ** 4;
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
