import { Level, Edge, Point, findEulerianPath } from './types';

function createEdge(from: number, to: number, type: 'normal' | 'one-way' = 'normal'): Edge {
  const min = Math.min(from, to);
  const max = Math.max(from, to);
  return { from, to, type, id: `${min}-${max}` };
}

// Configuration for levels based on user request
export const LEVEL_CONFIG = [
  { id: 1, name: "Basic Shapes", draws: 10, themeIdx: 0 },
  { id: 2, name: "Squares & Patterns", draws: 20, themeIdx: 1 },
  { id: 3, name: "Letters & Numbers", draws: 30, themeIdx: 2 },
  { id: 4, name: "Simple Objects", draws: 40, themeIdx: 3 },
  { id: 5, name: "Animal Outlines", draws: 50, themeIdx: 4 },
  { id: 6, name: "Symmetry Puzzles", draws: 60, themeIdx: 5 },
  { id: 7, name: "Maze-Style", draws: 70, themeIdx: 6 },
  { id: 8, name: "Geometric Patterns", draws: 80, themeIdx: 7 },
  { id: 9, name: "Abstract Shapes", draws: 90, themeIdx: 8 },
  { id: 10, name: "Expert Challenges", draws: 100, themeIdx: 9 },
];

function seed(id: number, offset: number) {
  let t = id + offset;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function generateThemedLevel(id: number): Level {
  const nodes: Point[] = [];
  const edges: Edge[] = [];
  const centerX = 200;
  const centerY = 200;

  // Find which main level this belongs to
  let packIdx = 0;
  let subIdx = 0;
  let accumulated = 0;
  for (let i = 0; i < LEVEL_CONFIG.length; i++) {
    if (id <= accumulated + LEVEL_CONFIG[i].draws) {
      packIdx = i + 1;
      subIdx = id - accumulated - 1;
      break;
    }
    accumulated += LEVEL_CONFIG[i].draws;
  }

  const s1 = seed(id, 111);
  const s2 = seed(id, 222);
  const s3 = seed(id, 333);

  // Variety of layouts based on subIdx "type"
  const type = subIdx % 5;

  switch (packIdx) {
    case 1: { // Level 1: Geometric Primitives
      if (type === 0) { // Simple Polygon
        const sides = 3 + (subIdx % 3);
        const rad = 80 + s1 * 40;
        for (let j = 0; j < sides; j++) {
          const a = (j / sides) * Math.PI * 2 + s2;
          nodes.push({ x: centerX + Math.cos(a) * rad, y: centerY + Math.sin(a) * rad });
        }
        for (let j = 0; j < sides; j++) edges.push(createEdge(j, (j + 1) % sides));
      } else if (type === 1) { // Cross/Plus shape
        nodes.push({ x: 200, y: 100 }, { x: 200, y: 300 }, { x: 100, y: 200 }, { x: 300, y: 200 }, { x: 200, y: 200 });
        edges.push(createEdge(0, 4), createEdge(4, 1), createEdge(2, 4), createEdge(4, 3));
      } else { // V or Z shape
        const offset = 80 + s3 * 40;
        nodes.push({ x: 200 - offset, y: 100 }, { x: 200 + offset, y: 100 }, { x: 200 - offset, y: 300 }, { x: 200 + offset, y: 300 });
        if (subIdx % 2 === 0) {
          edges.push(createEdge(0, 2), createEdge(2, 1), createEdge(1, 3));
        } else {
          edges.push(createEdge(0, 3), createEdge(3, 2), createEdge(2, 1));
        }
      }
      break;
    }
    case 2: { // Level 2: Structured Mazes
      const size = 3;
      const spacing = 120;
      const startX = 200 - spacing;
      const startY = 200 - spacing;
      
      // Grid nodes
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          nodes.push({ x: startX + c * spacing + (seed(id, r*size+c)-0.5)*20, y: startY + r * spacing });
        }
      }

      // Unique paths through grid
      if (subIdx % 2 === 0) { // S-curve
        edges.push(createEdge(0,1), createEdge(1,2), createEdge(2,5), createEdge(5,4), createEdge(4,3), createEdge(3,6), createEdge(6,7), createEdge(7,8));
      } else { // Spiral
        edges.push(createEdge(0,1), createEdge(1,2), createEdge(2,5), createEdge(5,8), createEdge(8,7), createEdge(7,6), createEdge(6,3), createEdge(3,4));
      }
      break;
    }
    case 3: { // Level 3: Starbursts and Spires
      const points = 5 + (subIdx % 4);
      const innerRad = 40 + s1 * 20;
      const outerRad = 120 + s2 * 30;

      for (let j = 0; j < points; j++) {
        const a = (j / points) * Math.PI * 2 + s3;
        nodes.push({ x: centerX + Math.cos(a) * outerRad, y: centerY + Math.sin(a) * outerRad });
        nodes.push({ x: centerX + Math.cos(a + Math.PI/points) * innerRad, y: centerY + Math.sin(a + Math.PI/points) * innerRad });
      }

      for (let j = 0; j < nodes.length; j++) {
        edges.push(createEdge(j, (j + 1) % nodes.length));
      }
      break;
    }
    default: { // Master Levels: High Visual Variety
      const pattern = subIdx % 4;
      if (pattern === 0) { // Fractal Tree-ish
        nodes.push({ x: 200, y: 350 }, { x: 200, y: 250 }, { x: 100, y: 150 }, { x: 300, y: 150 }, { x: 50, y: 50 }, { x: 150, y: 50 }, { x: 250, y: 50 }, { x: 350, y: 50 });
        edges.push(createEdge(0,1), createEdge(1,2), createEdge(1,3), createEdge(2,4), createEdge(2,5), createEdge(3,6), createEdge(3,7));
      } else if (pattern === 1) { // Concentric Circles Segmented
        const rads = [60, 120];
        const segs = 4;
        rads.forEach((r, ri) => {
          for(let i=0; i<segs; i++) {
            const a = (i/segs) * Math.PI * 2 + (ri * Math.PI/4);
            nodes.push({ x: 200 + Math.cos(a)*r, y: 200 + Math.sin(a)*r });
          }
        });
        for(let i=0; i<4; i++) {
          edges.push(createEdge(i, (i+1)%4), createEdge(i+4, (i+1)%4 + 4), createEdge(i, i+4));
        }
      } else { // Abstract String Art
        const count = 6 + (subIdx % 4);
        for(let i=0; i<count; i++) {
           const a = (i/count) * Math.PI * 2 + s1;
           const r = 100 + Math.sin(i*2 + s2)*50;
           nodes.push({ x: 200 + Math.cos(a)*r, y: 200 + Math.sin(a)*r });
        }
        for(let i=0; i<count-1; i++) {
            edges.push(createEdge(i, i+1));
            if(i < count-3) edges.push(createEdge(i, i+3));
        }
      }
      break;
    }
  }

  const level: Level = { id, nodes, edges };
  if (!findEulerianPath(level)) {
    level.edges = nodes.map((_, i) => createEdge(i, (i + 1) % nodes.length));
    if (nodes.length > 5) {
        level.edges.push(createEdge(0, 2), createEdge(2, 4), createEdge(4, 1), createEdge(1, 3), createEdge(3, 0));
    }
  }
  return level;
}

export const LEVELS: Level[] = [];
const TOTAL_DRAWS = LEVEL_CONFIG.reduce((acc, curr) => acc + curr.draws, 0);
for (let i = 1; i <= TOTAL_DRAWS; i++) {
  LEVELS.push(generateThemedLevel(i));
}
