export interface Point {
  x: number;
  y: number;
}

export type EdgeType = 'normal' | 'one-way' | 'locked';

export interface Edge {
  from: number;
  to: number;
  type: EdgeType;
  id: string;
}

export interface Level {
  id: number;
  nodes: Point[];
  edges: Edge[];
  startNode?: number; 
  hints?: number[]; 
}

/**
 * Finds an Eulerian path in the graph if it exists.
 * Optionally respects a starting node.
 */
export function findEulerianPath(level: Level, startNodeIdx: number | null = null): number[] | null {
  if (!level || !level.nodes || level.nodes.length === 0) return null;
  const adj: number[][] = Array(level.nodes.length).fill(0).map(() => []);
  
  level.edges.forEach((edge) => {
    if (adj[edge.from] && adj[edge.to]) {
      adj[edge.from].push(edge.to);
      adj[edge.to].push(edge.from);
    }
  });

  const oddNodes = adj.map((neighbors, i) => neighbors.length % 2 !== 0 ? i : -1).filter(i => i !== -1);
  
  let possibleStarts: number[] = [];
  if (startNodeIdx !== null) {
    // If a start node is provided, it must be the start
    possibleStarts = [startNodeIdx];
  } else {
    possibleStarts = oddNodes.length === 0 ? [0] : (oddNodes.length === 2 ? oddNodes : []);
  }
  
  if (possibleStarts.length === 0) return null;

  for (const startNode of possibleStarts) {
    const path: number[] = [];
    const usedEdges = new Set<string>();
    const currentAdj = adj.map(a => [...a]);

    // Fleury's algorithm or Hierholzer's is better, but DFS with backtracking for small graphs works
    function findPath(u: number, currentPath: number[]): number[] | null {
      if (usedEdges.size === level.edges.length) return currentPath;

      const neighbors = currentAdj[u] || [];
      for (const v of neighbors) {
        const key = [u, v].sort((a, b) => a - b).join('-');
        if (!usedEdges.has(key)) {
          usedEdges.add(key);
          const result = findPath(v, [...currentPath, v]);
          if (result) return result;
          usedEdges.delete(key);
        }
      }
      return null;
    }

    const result = findPath(startNode, [startNode]);
    if (result) return result;
  }

  return null;
}

/**
 * Fallback: Finds the longest path using unused edges.
 */
export function findBestAvailablePath(level: Level, startNodeIdx: number, visitedEdges: string[]): number[] | null {
  const remainingEdges = level.edges.filter(e => !visitedEdges.includes(e.id));
  if (remainingEdges.length === 0) return null;

  const adj: number[][] = Array(level.nodes.length).fill(0).map(() => []);
  remainingEdges.forEach(edge => {
    adj[edge.from].push(edge.to);
    adj[edge.to].push(edge.from);
  });

  let bestPath: number[] = [];
  const used = new Set<string>();

  function dfs(u: number, currentPath: number[]) {
    if (currentPath.length > bestPath.length) {
      bestPath = [...currentPath];
    }
    
    // Safety break for complexity
    if (bestPath.length === remainingEdges.length + 1) return;

    const neighbors = adj[u] || [];
    for (const v of neighbors) {
       const key = [u, v].sort((a, b) => a - b).join('-');
       if (!used.has(key)) {
         used.add(key);
         dfs(v, [...currentPath, v]);
         used.delete(key);
         if (bestPath.length === remainingEdges.length + 1) return;
       }
    }
  }

  dfs(startNodeIdx, [startNodeIdx]);
  return bestPath.length > 1 ? bestPath : null;
}

export interface GameState {
  currentLevel: number;
  unlockedLevels: number;
  coins: number;
  unlockedThemes: string[];
  currentTheme: string;
  bestTimes: Record<number, number>;
}

export interface GameMode {
  type: 'normal' | 'challenge' | 'daily';
}
