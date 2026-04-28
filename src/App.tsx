import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Settings, 
  RotateCcw, 
  Lightbulb, 
  Play, 
  Trophy, 
  Coins, 
  Sun, 
  Moon, 
  Palette,
  ChevronLeft,
  ChevronRight,
  Clock,
  Calendar,
  Lock,
  Wand2,
  Zap,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import { LEVELS, LEVEL_CONFIG } from './levels';
import { Point, Edge, Level, GameState, GameMode, findEulerianPath, findBestAvailablePath } from './types';

// --- STYLING CONSTANTS ---
const THEMES = {
  pink: { bg: 'bg-[#FF91D8]', accent: '#2B2B2B', line: '#FFFFFF', lineActive: '#2D3450', btn: 'bg-[#FF91D8]', preview: 'bg-[#FD7ECF]' },
  purple: { bg: 'bg-[#919DFF]', accent: '#2B2B2B', line: '#FFFFFF', lineActive: '#2D3450', btn: 'bg-[#919DFF]', preview: 'bg-[#7C8BFF]' },
  green: { bg: 'bg-[#62D792]', accent: '#2B2B2B', line: '#FFFFFF', lineActive: '#2D3450', btn: 'bg-[#62D792]', preview: 'bg-[#4ECB82]' },
  peach: { bg: 'bg-[#FFA491]', accent: '#2B2B2B', line: '#FFFFFF', lineActive: '#2D3450', btn: 'bg-[#FFA491]', preview: 'bg-[#FF8B75]' },
  lime: { bg: 'bg-[#B4FF91]', accent: '#2B2B2B', line: '#FFFFFF', lineActive: '#2D3450', btn: 'bg-[#B4FF91]', preview: 'bg-[#9FEF77]' },
  ocean: { bg: 'bg-[#43B2FF]', accent: '#FFFFFF', line: '#FFFFFF', lineActive: '#004C83', btn: 'bg-[#43B2FF]', preview: 'bg-[#2A9BFF]' },
  sunset: { bg: 'bg-[#FF7E5F]', accent: '#FFFFFF', line: '#FFFFFF', lineActive: '#6B2412', btn: 'bg-[#FF7E5F]', preview: 'bg-[#FF6A46]' },
  mint: { bg: 'bg-[#7EEDC2]', accent: '#2B2B2B', line: '#FFFFFF', lineActive: '#2D5948', btn: 'bg-[#7EEDC2]', preview: 'bg-[#5EE2B0]' },
  berry: { bg: 'bg-[#BF55EC]', accent: '#FFFFFF', line: '#FFFFFF', lineActive: '#4C1F5E', btn: 'bg-[#BF55EC]', preview: 'bg-[#AB3DE0]' }
};

const getLevelTheme = (levelId: number) => {
  const keys = Object.keys(THEMES) as (keyof typeof THEMES)[];
  return THEMES[keys[levelId % keys.length]];
};

// --- COMPONENT: LEVEL THUMBNAIL ---
const LevelThumbnail: React.FC<{ level: Level; size?: number; color?: string; strokeWidth?: number }> = ({ level, size = 60, color = "#FFF", strokeWidth = 5 }) => {
  if (!level || !level.nodes) return null;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !level.nodes || level.nodes.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // Calculate bounds to center and fit
    const nodes = level.nodes;
    const minX = Math.min(...nodes.map(n => n.x));
    const maxX = Math.max(...nodes.map(n => n.x));
    const minY = Math.min(...nodes.map(n => n.y));
    const maxY = Math.max(...nodes.map(n => n.y));

    const levelWidth = maxX - minX || 1;
    const levelHeight = maxY - minY || 1;
    const padding = size * 0.15;
    
    const scale = (size - padding * 2) / Math.max(levelWidth, levelHeight);
    const offsetX = (size - levelWidth * scale) / 2 - minX * scale;
    const offsetY = (size - levelHeight * scale) / 2 - minY * scale;
    
    // Shadow
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = strokeWidth + 3;
    level.edges.forEach(edge => {
      const p1 = level.nodes[edge.from];
      const p2 = level.nodes[edge.to];
      if (!p1 || !p2) return;
      ctx.beginPath();
      ctx.moveTo(p1.x * scale + offsetX, p1.y * scale + offsetY + 2);
      ctx.lineTo(p2.x * scale + offsetX, p2.y * scale + offsetY + 2);
      ctx.stroke();
    });

    // Main line
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeWidth;
    level.edges.forEach(edge => {
      const p1 = level.nodes[edge.from];
      const p2 = level.nodes[edge.to];
      if (!p1 || !p2) return;
      ctx.beginPath();
      ctx.moveTo(p1.x * scale + offsetX, p1.y * scale + offsetY);
      ctx.lineTo(p2.x * scale + offsetX, p2.y * scale + offsetY);
      ctx.stroke();
    });
  }, [level, size, color, strokeWidth]);

  return <canvas ref={canvasRef} width={size} height={size} className="drop-shadow-sm" />;
};

// --- COMPONENT: PACK COMPLETE OVERLAY ---
const PackCompleteOverlay: React.FC<{ packId: number; onContinue: () => void }> = ({ packId, onContinue }) => {
  const conf = LEVEL_CONFIG[packId - 1];
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-6"
    >
      <motion.div 
        initial={{ scale: 0.8, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-white rounded-[40px] w-full max-w-sm border-x-8 border-b-8 border-yellow-400 shadow-2xl p-8 flex flex-col items-center text-center gap-6"
      >
        <div className="w-24 h-24 bg-yellow-400 rounded-full flex items-center justify-center text-white shadow-xl -mt-20 border-4 border-white">
           <Trophy size={48} fill="currentColor" />
        </div>
        
        <div>
          <h2 className="text-4xl font-black text-slate-800 italic uppercase leading-none">Level {packId}</h2>
          <h3 className="text-2xl font-black text-yellow-500 uppercase tracking-tight mt-1">{conf.name}</h3>
        </div>
        
        <p className="text-slate-500 font-bold leading-tight">
          Amazing! You've mastered all the drawings in this level. Level {packId + 1} is now unlocked!
        </p>

        <button 
          onClick={onContinue}
          className="w-full py-5 rounded-2xl bg-[#FFC500] text-white border-b-6 border-[#C99B00] text-2xl font-black shadow-xl active:translate-y-1 active:border-b-0 transition-all flex items-center justify-center gap-3 uppercase italic"
        >
          Next Level <ChevronRight size={28} />
        </button>
      </motion.div>
    </motion.div>
  );
};

// --- UTILS ---
const showInterstitialAd = () => {
  console.log("Ad shown");
};

const getDistance = (p1: Point, p2: Point) => Math.hypot(p2.x - p1.x, p2.y - p1.y);

// --- COMPONENT: GAME BOARD ---
const GameBoard: React.FC<{
  level: Level;
  onComplete: () => void;
  onError: () => void;
  onCoinUpdate: (delta: number) => void;
  showHint: boolean;
  selectedPack: number;
}> = ({ level, onComplete, onError, showHint, selectedPack }) => {
  if (!level || !level.nodes || !level.edges) return null;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visitedEdges, setVisitedEdges] = useState<string[]>([]);
  const [currentNodeIdx, setCurrentNodeIdx] = useState<number | null>(null);
  const [nodeHistory, setNodeHistory] = useState<number[]>([]);
  const [edgeHistory, setEdgeHistory] = useState<string[][]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [touchPos, setTouchPos] = useState<Point | null>(null);
  const [errorVisible, setErrorVisible] = useState(false);
  const completionTriggeredRef = useRef<number | null>(null);
  
  const theme = getLevelTheme(level.id);
  const hintPath = useMemo(() => {
    if (!showHint) return null;
    
    // 1. Try to find complete solution from current state
    if (currentNodeIdx !== null) {
      // Create a virtual level with only remaining edges
      const remainingEdges = level.edges.filter(e => !visitedEdges.includes(e.id));
      const virtualLevel: Level = { ...level, edges: remainingEdges };
      const path = findEulerianPath(virtualLevel, currentNodeIdx);
      if (path) return path;
      
      // 2. Fallback: longest available path from here
      return findBestAvailablePath(level, currentNodeIdx, visitedEdges);
    }
    
    // 3. Not started: find any valid Eulerian path for the whole level
    return findEulerianPath(level);
  }, [showHint, level, currentNodeIdx, visitedEdges]);

  const findEdge = (n1: number, n2: number) => {
    return level.edges.find(e => 
      (e.from === n1 && e.to === n2) || (e.from === n2 && e.to === n1)
    );
  };

  const resetProgress = () => {
    setVisitedEdges([]);
    setCurrentNodeIdx(null);
    setNodeHistory([]);
    setEdgeHistory([]);
    setIsDrawing(false);
    setErrorVisible(false);
    completionTriggeredRef.current = null;
  };

  const handleUndo = () => {
    if (nodeHistory.length === 0) {
      resetProgress();
      return;
    }
    
    const prevNodes = [...nodeHistory];
    const prevEdgesSets = [...edgeHistory];
    
    prevNodes.pop(); // Remove current
    const lastEdges = prevEdgesSets.pop() || [];
    
    setNodeHistory(prevNodes);
    setEdgeHistory(prevEdgesSets);
    setCurrentNodeIdx(prevNodes.length > 0 ? prevNodes[prevNodes.length - 1] : null);
    setVisitedEdges(lastEdges);
  };

  useEffect(() => {
    resetProgress();
  }, [level.id]);

  const handleStart = (idx: number) => {
    if (currentNodeIdx !== null && idx !== currentNodeIdx) return;
    vibrate(10);
    setCurrentNodeIdx(idx);
    setNodeHistory([idx]);
    setEdgeHistory([[]]);
    setIsDrawing(true);
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDragging) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    
    const x = (clientX - rect.left) * (400 / rect.width);
    const y = (clientY - rect.top) * (400 / rect.height);
    const pos = { x, y };
    setTouchPos(pos);

    // If we haven't started yet, look for a starting node
    if (currentNodeIdx === null) {
      for (let i = 0; i < level.nodes.length; i++) {
        const node = level.nodes[i];
        if (Math.hypot(x - node.x, y - node.y) < 50) {
          handleStart(i);
          return;
        }
      }
      return;
    }

    for (let i = 0; i < level.nodes.length; i++) {
      if (i === currentNodeIdx) continue;
      const node = level.nodes[i];
      const dist = Math.hypot(x - node.x, y - node.y);

      if (dist < 45) { // Slightly more forgiving hit radius
        const edge = findEdge(currentNodeIdx, i);
        if (edge) {
          if (visitedEdges.includes(edge.id)) {
            handleFailure();
          } else {
            const newEdges = [...visitedEdges, edge.id];
            setVisitedEdges(newEdges);
            vibrate(5);
            setCurrentNodeIdx(i);
            setNodeHistory(prev => [...prev, i]);
            setEdgeHistory(prev => [...prev, visitedEdges]);
            
            // Small spark effect on connection
            confetti({
              particleCount: 15,
              spread: 40,
              origin: { 
                x: clientX / window.innerWidth, 
                y: clientY / window.innerHeight 
              },
              colors: [theme.lineActive, '#FFFFFF'],
              gravity: 1.2,
              scalar: 0.6,
              ticks: 30
            });
            
            if (newEdges.length === level.edges.length) {
              handleWin();
            }
          }
        }
        break;
      }
    }
  };

  const handleFailure = () => {
    if (errorVisible) return;
    vibrate([30, 30, 30]);
    setErrorVisible(true);
    setIsDrawing(false);
    onError();
    setTimeout(() => {
      resetProgress();
    }, 500);
  };

  const handleWin = () => {
    if (completionTriggeredRef.current === level.id) return;
    completionTriggeredRef.current = level.id;
    
    setIsDrawing(false);
    setTouchPos(null);
    onComplete();
    
    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 },
      colors: [theme.lineActive, '#FFFFFF', '#FFD700']
    });
  };

  const handleEnd = () => {
    if (isDragging && visitedEdges.length < level.edges.length) {
      if (visitedEdges.length > 0) resetProgress();
    }
    setIsDrawing(false);
    setIsDragging(false);
    setTouchPos(null);
  };

  const handleStartNode = (clientX: number, clientY: number) => {
    if (errorVisible) return;
    setIsDragging(true);
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (400 / rect.width);
    const y = (clientY - rect.top) * (400 / rect.height);
    setTouchPos({ x, y });
    
    level.nodes.forEach((n, i) => {
      if (Math.hypot(x - n.x, y - n.y) < 50) {
        handleStart(i);
      }
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const updateCanvasScale = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.scale(dpr * (rect.width / 400), dpr * (rect.height / 400));
    };

    updateCanvasScale();
    window.addEventListener('resize', updateCanvasScale);
    return () => window.removeEventListener('resize', updateCanvasScale);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      
      // The rest of the drawing code uses the scaled coordinates (0-400)

      // 1. Draw Full Hint Path (Ghost)
      if (hintPath) {
        ctx.save();
        ctx.beginPath();
        ctx.lineWidth = 14;
        ctx.strokeStyle = '#00000008'; // Very faint ghost path
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < hintPath.length - 1; i++) {
          const p1 = level.nodes[hintPath[i]];
          const p2 = level.nodes[hintPath[i+1]];
          if (p1 && p2) {
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // 2. Draw Completed Edges
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      level.edges.forEach(edge => {
        const p1 = level.nodes[edge.from];
        const p2 = level.nodes[edge.to];
        if (!p1 || !p2) return;
        
        const isVisited = visitedEdges.includes(edge.id);
        
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = isVisited ? theme.lineActive : theme.line;
        ctx.lineWidth = 22;
        ctx.stroke();

        if (!isVisited) {
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = '#00000018';
          ctx.lineWidth = 16;
          ctx.stroke();
        }
      });

      // 3. Draw Rubber-Band Line (from current node to pencil tip)
      if (isDragging && currentNodeIdx !== null && touchPos) {
        const startNode = level.nodes[currentNodeIdx];
        if (startNode) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(startNode.x, startNode.y);
          ctx.lineTo(touchPos.x, touchPos.y);
          ctx.strokeStyle = theme.lineActive;
          ctx.lineWidth = 12;
          ctx.lineCap = 'round';
          ctx.setLineDash([5, 8]); 
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. Draw Hint Highlight (Next Move)
      if (showHint && hintPath && !completionTriggeredRef.current) {
        // If we have a path, the next move is hintPath[1] (since hintPath[0] is current)
        // because our dynamic pathfinder returns a path starting from current.
        // Unless we haven't started, then use hintPath[0] to hintPath[1]
        const isNotStarted = currentNodeIdx === null;
        const nextIdx = isNotStarted ? hintPath[1] : hintPath[1]; 
        const p1Idx = isNotStarted ? hintPath[0] : (currentNodeIdx !== null ? currentNodeIdx : hintPath[0]);
        const p2Idx = hintPath[1];

        if (level.nodes[p1Idx] && level.nodes[p2Idx]) {
          const p1 = level.nodes[p1Idx];
          const p2 = level.nodes[p2Idx];
          
          ctx.save();
          // Outer Glow
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = theme.lineActive + '44';
          ctx.lineWidth = 45;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Main Pulse Line
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          const pulse = (Math.sin(Date.now() / 200) + 1) / 2; // 0 to 1
          ctx.strokeStyle = theme.lineActive + Math.floor(100 + pulse * 155).toString(16).padStart(2, '0');
          ctx.lineWidth = 26;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Core dashed line
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = '#FFFFFF88';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -Date.now() / 40;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5. Draw Nodes
      level.nodes.forEach((node, idx) => {
        const isCurrent = idx === currentNodeIdx;
        
        // Next move pulse if hint is on
        if (hintPath) {
          const nextIdx = hintPath[nodeHistory.length];
          const isNext = idx === nextIdx;
          const isStartHint = currentNodeIdx === null && idx === hintPath[0];
          
          if (isNext || isStartHint) {
            ctx.beginPath();
            ctx.arc(node.x, node.y, 35 + Math.sin(Date.now() / 150) * 10, 0, Math.PI * 2);
            ctx.fillStyle = theme.lineActive + '66';
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(node.x, node.y, 25, 0, Math.PI * 2);
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        }

        if (isCurrent) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, 22, 0, Math.PI * 2);
          ctx.fillStyle = theme.lineActive + '44';
          ctx.fill();
          
          ctx.beginPath();
          ctx.arc(node.x, node.y, 14, 0, Math.PI * 2);
          ctx.fillStyle = theme.lineActive;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(node.x, node.y, 14, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          
          ctx.strokeStyle = '#00000022';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationFrameId);
  }, [level, visitedEdges, currentNodeIdx, touchPos, isDragging, theme, hintPath, nodeHistory]);

  return (
    <motion.div 
      id="game-board-container"
      animate={errorVisible ? { x: [-10, 10, -10, 10, 0] } : {}}
      transition={{ duration: 0.4 }}
      className="relative w-full aspect-square max-w-[440px] mx-auto bg-black/10 rounded-[60px] p-8 shadow-[inset_0_4px_12px_rgba(0,0,0,0.2)] transition-all duration-700"
    >
      <canvas
        id="game-canvas"
        ref={canvasRef}
        className="w-full h-full touch-none cursor-pointer drop-shadow-2xl"
        onMouseDown={(e) => handleStartNode(e.clientX, e.clientY)}
        onMouseMove={handleMove}
        onMouseUp={handleEnd}
        onMouseLeave={handleEnd}
        onTouchStart={(e) => {
          e.preventDefault();
          handleStartNode(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchMove={(e) => {
          e.preventDefault();
          handleMove(e);
        }}
        onTouchEnd={handleEnd}
      />
      
      {touchPos && isDragging && (
        <div 
          className="absolute pointer-events-none transform -translate-x-1/2 -translate-y-full rotate-[15deg] drop-shadow-[0_15px_30px_rgba(0,0,0,0.4)]"
          style={{ left: `${(touchPos.x / 400) * 100}%`, top: `${(touchPos.y / 400) * 100}%` }}
        >
          <div className="flex flex-col items-center">
            {/* Eraser */}
            <div className="w-5 h-3 bg-[#FF9BB2] rounded-t-lg border-x border-t border-black/10" />
            {/* Metal Ring */}
            <div className="w-5 h-2 bg-[#BCCAD6] border-x border-black/10" />
            {/* Pencil Body */}
            <div className="w-5 h-24 bg-[#FFD300] border-x border-black/10 flex">
              <div className="flex-1 bg-white/20" />
              <div className="flex-1 bg-black/5" />
            </div>
            {/* Wood Tip */}
            <div 
              className="w-5 h-6 bg-[#E6C9A2]" 
              style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
            />
            {/* Graphite Lead */}
            <div 
              className="w-1.5 h-2 bg-[#2D3450] -mt-2" 
              style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
            />
          </div>
        </div>
      )}

      <div className="absolute top-8 right-8 flex flex-col gap-4">
        <button 
          onClick={resetProgress}
          className="w-12 h-12 bg-white text-[#FF4C4C] rounded-2xl shadow-[0_6px_0_#E2E8F0] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center border-4 border-slate-100"
          title="Reset"
        >
          <RotateCcw size={22} />
        </button>
        <button 
          onClick={(e) => { e.stopPropagation(); handleUndo(); }}
          className={`w-12 h-12 bg-white text-[#1CB0F6] rounded-2xl shadow-[0_6px_0_#E2E8F0] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center border-4 border-slate-100 ${visitedEdges.length === 0 ? 'opacity-50 grayscale' : ''}`}
          title="Undo"
          disabled={visitedEdges.length === 0}
        >
          <RotateCcw size={22} className="-scale-x-100" />
        </button>
      </div>

      <AnimatePresence>
        {completionTriggeredRef.current === level.id && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-50 flex items-center justify-center p-8 pointer-events-none"
          >
            <motion.div 
              initial={{ scale: 0.5, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              className="bg-white rounded-[40px] p-8 shadow-2xl border-x-8 border-b-8 border-yellow-400 flex flex-col items-center gap-6"
            >
              <h3 className="text-4xl font-black text-slate-800 italic uppercase">Awesome!</h3>
              <div className="w-24 h-24 bg-yellow-400 rounded-full flex items-center justify-center text-white shadow-xl">
                 <Play size={48} fill="currentColor" className="ml-2" />
              </div>
              <div className="flex items-center gap-2">
                 <Coins className="text-yellow-400" />
                 <span className="text-2xl font-black text-slate-700">+{selectedPack * 100}</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {errorVisible && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-red-500/10 rounded-[60px] pointer-events-none"
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// --- HELPERS ---
const vibrate = (pattern: number | number[] = 10) => {
  if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
    try {
      window.navigator.vibrate(pattern);
    } catch (e) {
      // Ignore vibration errors
    }
  }
};

export default function App() {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    // Initial loading simulation for splash screen
    const timer = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  const [gameState, setGameState] = useState<GameState>(() => {
    const saved = localStorage.getItem('oneLine_state');
    return saved ? JSON.parse(saved) : {
      currentLevel: 1,
      unlockedLevels: 1,
      coins: 100,
      unlockedThemes: ['pink', 'purple', 'green', 'peach', 'lime', 'ocean', 'sunset', 'mint', 'berry'],
      currentTheme: 'pink',
      bestTimes: {}
    };
  });

  const [view, setView] = useState<'menu' | 'play' | 'levels' | 'themes' | 'your-draw'>('menu');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [packOpen, setPackOpen] = useState(false);
  const [selectedPack, setSelectedPack] = useState(1);
  const [customLevel, setCustomLevel] = useState<Level | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [prompt, setPrompt] = useState('');

  // Name Game States
  const [namePuzzles, setNamePuzzles] = useState<Level[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isNameMode, setIsNameMode] = useState(false);
  const magicSteps = useMemo(() => {
    const trimmed = prompt.trim().toUpperCase();
    if (trimmed.length > 0 && trimmed.length <= 8) {
      return trimmed.split('').filter(char => char.match(/[A-Z0-9]/));
    }
    return trimmed.length > 0 ? [trimmed] : [];
  }, [prompt]);
  
  const getPackRange = (packId: number) => {
    let start = 1;
    for (let i = 0; i < packId - 1; i++) {
      start += LEVEL_CONFIG[i].draws;
    }
    const end = start + LEVEL_CONFIG[packId - 1].draws - 1;
    return { start, end };
  };

  const isPackUnlocked = (packId: number) => {
    if (packId === 1) return true;
    let required = 1;
    for (let i = 0; i < packId - 1; i++) {
      required += LEVEL_CONFIG[i].draws;
    }
    return gameState.unlockedLevels >= required;
  };

  const getPackProgress = (packId: number) => {
    const { start, end } = getPackRange(packId);
    const completed = Math.max(0, Math.min(LEVEL_CONFIG[packId-1].draws, gameState.unlockedLevels - start));
    return { completed, total: LEVEL_CONFIG[packId-1].draws };
  };

  const [hintActive, setHintActive] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [showPackComplete, setShowPackComplete] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem('oneLine_state', JSON.stringify(gameState));
  }, [gameState]);

  useEffect(() => {
    setHintActive(false);
    setFailCount(0);
  }, [gameState.currentLevel]);

  const currentLevelData = useMemo(() => {
    if (view === 'play' && isNameMode) {
      return namePuzzles[currentStep] || { id: -1, nodes: [], edges: [] };
    }
    if (view === 'play' && customLevel) return customLevel;
    return LEVELS.find(l => l.id === gameState.currentLevel) || LEVELS[0];
  }, [gameState.currentLevel, customLevel, view, isNameMode, namePuzzles, currentStep]);

  const currentThemeData = THEMES[gameState.currentTheme as keyof typeof THEMES] || THEMES.pink;
  const theme = currentThemeData;

  const generateMagicPuzzles = async () => {
    const steps = magicSteps;
    if (steps.length === 0) return;
    
    setIsGenerating(true);
    setNamePuzzles([]);
    setCurrentStep(0);
    setIsNameMode(true);
    setView('play');

    try {
      if (!process.env.GEMINI_API_KEY) {
        throw new Error('Gemini API key is not configured.');
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-preview",
        contents: `Designer: Create a sequence of one-line drawing puzzles to draw: ${prompt.trim().toUpperCase()}. 
                   Break it down into these components/steps: ${steps.join(', ')}.
                   
                   CRITICAL RULES for EACH step:
                   1. Form the skeletal shape of the component (e.g. if the step is 'S', draw capital S).
                   2. MUST be a single connected Eulerian Path (user never lifts pen). 
                   3. Ensure the graph is connected and has AT MOST 2 odd-degree nodes. 
                   4. Complexity: 6-12 nodes per step.
                   
                   JSON format only: { "puzzles": [ { "label": string, "nodes": [{x,y}], "edges": [{from,to}] }, ... ] }
                   Coordinates: x 100-300, y 100-300.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              puzzles: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    nodes: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } }, required: ["x", "y"] } },
                    edges: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { from: { type: Type.INTEGER }, to: { type: Type.INTEGER } }, required: ["from", "to"] } }
                  },
                  required: ["label", "nodes", "edges"]
                }
              }
            },
            required: ["puzzles"]
          }
        }
      });

      if (!response || !response.text) throw new Error('Magic missed!');
      const data = JSON.parse(response.text.trim());
      
      const levels: Level[] = data.puzzles.map((p: any, pIdx: number) => ({
        id: Date.now() + pIdx,
        nodes: p.nodes.map((n: any) => ({ x: Number(n.x), y: Number(n.y) })),
        edges: p.edges.map((e: any, i: number) => ({
          from: e.from,
          to: e.to,
          id: `magic-${p.label}-${pIdx}-${i}`,
          type: 'normal'
        }))
      }));

      setNamePuzzles(levels);
    } catch (err: any) {
      alert("Error generating magic draw: " + err.message);
      setIsNameMode(false);
      setView('your-draw');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleLevelComplete = React.useCallback(() => {
    if (isNameMode) {
      if (currentStep < namePuzzles.length - 1) {
        setTimeout(() => {
          setCurrentStep(prev => prev + 1);
          setHintActive(false);
        }, 1500);
      } else {
        setTimeout(() => {
          setView('complete');
          setHintActive(false);
        }, 1500);
      }
      return;
    }
    if (customLevel) {
      confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
      setTimeout(() => {
        setCustomLevel(null);
        setView('your-draw');
      }, 2000);
      return;
    }
    setGameState(prev => {
      const isNew = prev.currentLevel === prev.unlockedLevels;
      if (prev.currentLevel % 3 === 0) showInterstitialAd();
      
      const newUnlocked = isNew ? prev.unlockedLevels + 1 : prev.unlockedLevels;
      
      // Check for Pack Completion
      let currentPackEnd = 0;
      let packCompletedId = null;
      for (const conf of LEVEL_CONFIG) {
        currentPackEnd += conf.draws;
        if (prev.currentLevel === currentPackEnd && isNew) {
          packCompletedId = conf.id;
        }
      }

      const nextLevel = prev.currentLevel + 1;
      const isGameFinished = nextLevel > LEVELS.length;

      setTimeout(() => {
        if (packCompletedId) {
          confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
          setShowPackComplete(packCompletedId);
        } else if (isGameFinished) {
          setView('levels');
        } else {
          setGameState(p => {
            // Sync selected pack if we crossed into a new one
            let acc = 0;
            let targetPack = selectedPack;
            for(let i=0; i<LEVEL_CONFIG.length; i++) {
              acc += LEVEL_CONFIG[i].draws;
              if (nextLevel <= acc) {
                targetPack = i + 1;
                break;
              }
            }
            setSelectedPack(targetPack);
            return { ...p, currentLevel: nextLevel };
          });
        }
      }, 1500);

      return {
        ...prev,
        unlockedLevels: newUnlocked,
        coins: prev.coins + (selectedPack * 10)
      };
    });
  }, [selectedPack, isNameMode, currentStep, namePuzzles, customLevel]);

  const handleCoinUpdate = React.useCallback((delta: number) => {
    setGameState(prev => ({ ...prev, coins: prev.coins + delta }));
  }, []);

  const handleError = React.useCallback(() => {
    setFailCount(f => f + 1);
  }, []);

  return (
    <div className={`h-[100dvh] w-full fixed inset-0 ${theme.bg} transition-colors duration-1000 font-sans overflow-hidden text-slate-900 select-none`}>
      <AnimatePresence>
        {loading && (
          <motion.div 
            key="splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-[#FFC500] flex flex-col items-center justify-center"
          >
            <motion.div 
              animate={{ 
                scale: [1, 1.1, 1],
                rotate: [0, 5, -5, 0]
              }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="text-white text-center"
            >
              <h1 className="text-5xl font-black italic drop-shadow-xl mb-4">ONELINE</h1>
              <div className="flex gap-1 justify-center">
                {[0, 1, 2].map(i => (
                  <motion.div 
                    key={i}
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ repeat: Infinity, duration: 1, delay: i * 0.2 }}
                    className="w-3 h-3 bg-white rounded-full"
                  />
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {view === 'menu' && !loading && (
          <motion.div key="menu" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.2, opacity: 0 }} className="flex flex-col items-center justify-center h-full px-6 py-8 w-full relative">
            {/* Safe Area Top Spacer */}
            {/* Settings Button */}
            <button 
              onClick={() => {
                vibrate();
                setSettingsOpen(true);
              }}
              className="absolute top-[max(1rem,env(safe-area-inset-top))] right-6 w-10 h-10 bg-white/20 backdrop-blur-md rounded-xl flex items-center justify-center text-white border border-white/20 active:scale-95 transition-all"
            >
              <Settings size={20} />
            </button>
            <div className="h-[env(safe-area-inset-top)] shrink-0" />
            
            <h1 className="text-3xl sm:text-6xl font-black text-white text-center drop-shadow-[0_6px_0_#00000044] mb-8 sm:mb-12 mt-auto">
              CAN YOU<br/><span className="text-6xl sm:text-9xl">DRAW IT?</span>
            </h1>

            <div className="flex flex-col gap-4 sm:gap-6 w-full max-w-[280px] sm:max-w-xs mb-auto">
              <button 
                id="menu-start-button"
                onClick={() => {
                  vibrate();
                  setView('play');
                }}
                className="py-5 sm:py-6 px-8 rounded-[35px] sm:rounded-[40px] bg-[#FFC500] text-white border-b-8 border-[#C99B00] text-2xl sm:text-3xl font-black shadow-2xl active:translate-y-2 active:border-b-0 transition-all flex items-center justify-center gap-3"
              >
                <Play size={28} fill="currentColor" /> START
              </button>
              <button 
                id="menu-name-button"
                onClick={() => {
                  vibrate();
                  setView('your-draw');
                  setPrompt('');
                }}
                className="py-5 sm:py-6 px-8 rounded-[35px] sm:rounded-[40px] bg-white text-[#1CB0F6] border-b-8 border-[#E2E8F0] text-xl sm:text-2xl font-black shadow-xl active:translate-y-2 active:border-b-0 transition-all flex items-center justify-center gap-3 uppercase italic"
              >
                <Sparkles size={28} /> MAGIC DRAW
              </button>
              <button 
                onClick={() => {
                  vibrate();
                  setView('levels');
                }}
                className="py-4 px-8 rounded-[25px] sm:rounded-[30px] bg-[#1CB0F6] text-white border-b-6 sm:border-b-8 border-[#168ECA] text-lg sm:text-xl font-black shadow-xl active:translate-y-2 active:border-b-0 transition-all flex items-center justify-center gap-3"
              >
                LEVELS
              </button>
            </div>
            
            <div className="mt-8 sm:mt-12 flex items-center gap-3 bg-black/20 px-6 py-3 rounded-full backdrop-blur-sm">
                <div className="w-8 h-8 rounded-full bg-yellow-400 border-2 border-white flex items-center justify-center">
                  <Coins size={16} className="text-white" />
                </div>
                <span className="text-white font-black text-xl tracking-tight">{gameState.coins}</span>
            </div>
          </motion.div>
        )}

        {view === 'play' && (
          <motion.div key="play" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col h-[100dvh] max-w-lg mx-auto w-full relative">
            {/* Header / Top Navigation */}
            <div className="flex items-center justify-between px-4 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] shrink-0 z-20">
              <button 
                id="back-to-menu-button"
                onClick={() => {
                  if (customLevel) {
                    setCustomLevel(null);
                    setView('your-draw');
                  } else {
                    setView('menu');
                  }
                }} 
                className="w-10 h-10 sm:w-12 sm:h-12 bg-white text-blue-500 rounded-2xl shadow-[0_4px_0_#CBD5E0] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center border-4 border-[#E2E8F0]"
              >
                <ChevronLeft size={24} />
              </button>
              
              <div className="bg-[#FFC500] rounded-2xl px-4 sm:px-6 py-1.5 sm:py-2 border-b-6 border-[#C99B00] shadow-lg transform -rotate-1 border-2 border-white/50 flex flex-col items-center">
                <span className="text-[9px] sm:text-[10px] uppercase font-black text-black/40 block text-center leading-none mb-0.5 tracking-widest leading-none mb-0.5 tracking-widest">
                  {isNameMode ? `STEP ${currentStep + 1}/${magicSteps.length}` : customLevel ? 'AI GENERATED' : `Reward +${selectedPack * 100}`}
                </span>
                <p className="text-white font-black text-lg sm:text-xl uppercase italic leading-none">
                  {isNameMode ? `DRAW: ${prompt}` : customLevel ? 'MAGIC DRAW' : `Level ${gameState.currentLevel}`}
                </p>
              </div>

              <button 
                onClick={() => setView('themes')}
                className="w-10 h-10 sm:w-12 sm:h-12 bg-[#FF4C4C] rounded-2xl border-b-6 border-[#CC3D3D] flex items-center justify-center text-white shadow-lg active:translate-y-1 active:border-b-0 transition-all border-2 border-white/20"
              >
                <Palette size={20} />
              </button>
            </div>

            <div className="text-center mt-3 sm:mt-6 shrink-0 px-4">
               <h2 className="text-white text-2xl sm:text-4xl font-black italic tracking-tight drop-shadow-[0_4px_0_rgba(0,0,0,0.1)] leading-tight">CAN YOU DRAW IT?</h2>
               <div className="h-1 w-8 sm:h-1.5 sm:w-12 bg-white/40 rounded-full mx-auto mt-1 sm:mt-2" />
            </div>

            <div className="flex-1 flex items-center justify-center p-4 min-h-0 relative">
              <div className="w-full max-w-[400px] aspect-square flex items-center justify-center">
                {isGenerating && isNameMode ? (
                  <div className="flex flex-col items-center gap-6 text-white text-center">
                    <div className="relative">
                      <RefreshCw className="animate-spin text-white/40" size={100} strokeWidth={1} />
                      <div className="absolute inset-0 flex items-center justify-center">
                         <Sparkles className="text-yellow-400 animate-pulse" size={40} />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-2xl font-black italic uppercase tracking-widest">Designing Magic...</p>
                      <p className="text-white/60 font-bold">Creating {magicSteps.length} individual puzzles</p>
                    </div>
                  </div>
                ) : (
                  <GameBoard 
                    level={currentLevelData} 
                    showHint={hintActive}
                    onComplete={handleLevelComplete} 
                    onError={handleError}
                    onCoinUpdate={handleCoinUpdate}
                    selectedPack={selectedPack}
                  />
                )}
              </div>
            </div>

            <div id="game-controls" className="px-6 sm:px-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex justify-between items-center w-full shrink-0 gap-4 sm:gap-6">
              <button 
                id="hint-button"
                onClick={() => { 
                  if (!hintActive) {
                    if (gameState.coins >= 50) {
                      setGameState(p => ({ ...p, coins: p.coins - 50 }));
                      setHintActive(true);
                    } else {
                      alert("Not enough coins! Level up to earn more.");
                    }
                  } else {
                    setHintActive(false);
                  }
                }}
                className={`h-14 flex-1 rounded-2xl border-b-6 flex gap-3 items-center justify-center text-white relative active:translate-y-1 active:border-b-0 transition-all ${hintActive ? 'bg-yellow-500 border-yellow-700' : 'bg-[#1CB0F6] border-[#168ECA]'}`}
              >
                <div className="bg-white/20 p-1.5 rounded-lg shadow-inner">
                  <Lightbulb size={20} className="text-white" />
                </div>
                <span className="font-black text-base uppercase tracking-wider">{hintActive ? 'Hide' : 'Hint'}</span>
                {!hintActive && (
                  <span className="absolute -top-1.5 -right-1.5 bg-yellow-400 text-[10px] text-black font-black px-2 py-0.5 rounded-full border-2 border-white shadow-lg">50</span>
                )}
              </button>

              <div className="flex items-center gap-2 sm:gap-3 bg-black/20 px-4 sm:px-6 h-14 rounded-2xl backdrop-blur-md shadow-xl border border-white/10 shrink-0">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-yellow-400 border-2 border-white flex items-center justify-center shadow-md">
                  <Coins size={14} className="text-white" />
                </div>
                <span className="text-white font-black text-xl sm:text-2xl tracking-tighter tabular-nums leading-none">{gameState.coins}</span>
              </div>
            </div>
          </motion.div>
        )}

        {view === 'levels' && (
          <motion.div key="levels" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} className="flex flex-col h-[100dvh] bg-[#9DE8F8]">
            {/* Screenshot Header Style */}
            <div className="flex flex-col items-center pt-6 sm:pt-8 pb-3 sm:pb-4 shrink-0 px-4">
               <h2 className="text-2xl sm:text-3xl text-white font-black drop-shadow-[0_4px_0_#3F80E5] tracking-tight text-center">100% FREE</h2>
               <h1 className="text-4xl sm:text-5xl text-white font-black drop-shadow-[0_4px_0_#3F80E5] -mt-1 sm:-mt-2 tracking-tighter text-center italic">DRAWINGS</h1>
            </div>

            <div className="flex-1 px-3 sm:px-4 pb-6 sm:pb-8 flex items-start justify-center overflow-hidden">
              <div className="bg-white rounded-[40px] w-full max-w-[360px] sm:max-w-sm border-x-4 sm:border-x-8 border-b-4 sm:border-b-8 border-[#3F80E5] shadow-2xl flex flex-col h-full max-h-[85vh] relative">
                
                {/* Header with Dropdown Trigger */}
                <div className="bg-[#4186F0] rounded-t-[30px] -mx-1 -mt-1 p-5 flex items-center justify-between mb-4 shadow-lg relative z-30">
                  <button onClick={() => setView('menu')} className="text-white active:scale-90 transition-transform"><ChevronLeft size={32} /></button>
                  
                  <div className="relative">
                    <button 
                      onClick={() => setPackOpen(!packOpen)}
                      className="flex flex-col items-center gap-0 text-white active:scale-95 transition-transform"
                    >
                      <span className="text-[10px] opacity-70 font-black uppercase tracking-widest leading-none">Level {selectedPack}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-xl italic uppercase tracking-tight">
                          {LEVEL_CONFIG[selectedPack - 1].name}
                        </span>
                        <div className={`transition-transform duration-300 ${packOpen ? 'rotate-180' : ''}`}>
                          <ChevronLeft size={20} className="-rotate-90" />
                        </div>
                      </div>
                    </button>

                    {/* Styled Dropdown Menu */}
                    <AnimatePresence>
                      {packOpen && (
                        <motion.div 
                          initial={{ opacity: 0, y: -20, scale: 0.9 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          className="absolute top-full left-1/2 -translate-x-1/2 mt-4 bg-white rounded-3xl shadow-2xl border-4 border-[#3F80E5] w-64 overflow-hidden z-50 overflow-y-auto max-h-[40vh] custom-scrollbar"
                        >
                          {LEVEL_CONFIG.map((conf) => {
                            const unlocked = isPackUnlocked(conf.id);
                            const { completed, total } = getPackProgress(conf.id);
                            
                            return (
                              <button
                                key={conf.id}
                                onClick={() => {
                                  setSelectedPack(conf.id);
                                  setPackOpen(false);
                                }}
                                className={`w-full p-4 font-black flex items-center justify-between transition-colors text-left ${conf.id === selectedPack ? 'bg-blue-50 text-[#3F80E5]' : 'text-slate-500 hover:bg-slate-50'} ${!unlocked ? 'opacity-80' : ''}`}
                              >
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs opacity-50 uppercase font-black tracking-wider">Level {conf.id}</span>
                                    {!unlocked && <Lock size={12} className="text-[#3F80E5]" />}
                                  </div>
                                  <span className="text-base leading-tight uppercase italic">{conf.name}</span>
                                  {unlocked ? (
                                    <span className="text-[10px] text-[#3F80E5] mt-0.5">{completed}/{total} Draws Done</span>
                                  ) : (
                                    <span className="text-[10px] text-slate-400 mt-0.5 italic">Locked - Complete previous level</span>
                                  )}
                                </div>
                                {conf.id === selectedPack && <div className="w-3 h-3 rounded-full bg-[#3F80E5]" />}
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  
                  <div className="w-8" />
                </div>

                <div className="flex-1 overflow-y-auto px-4 pb-4 custom-scrollbar">
                  <div className="grid grid-cols-3 gap-4">
                    {(() => {
                      const { start, end } = getPackRange(selectedPack);
                      return LEVELS.slice(start - 1, end).map((l, idx) => {
                        const isLocked = l.id > gameState.unlockedLevels;
                        
                        // Engaging sub-level names
                        const subLevelNames = [
                          "Triangle Twist", "Hidden Cat", "Maze Runner", "Double Star", 
                          "Zigzag Rush", "Spiral Trap", "Circle Quest", "Diamond Dash",
                          "Square Squeeze", "Hexa Hop", "Starry Night", "Point Pivot",
                          "Line Leap", "Cross Corner", "Orbit Path", "Neon Node"
                        ];
                        const subName = subLevelNames[idx % subLevelNames.length];
                        
                        const buttonColors = [
                          'bg-[#A08CFE] border-[#8A76E5]', // Purple
                          'bg-[#76E181] border-[#5BC966]', // Green
                          'bg-[#FE8C8C] border-[#E57676]', // Pink/Red
                          'bg-[#99C5FF] border-[#76A6E5]', // Blue
                          'bg-[#FFD93D] border-[#E5C232]', // Yellow
                          'bg-[#FF8E3C] border-[#E5762F]', // Orange
                        ];
                        const bgColor = buttonColors[idx % buttonColors.length];
                        
                        return (
                          <button
                            key={l.id}
                            disabled={isLocked}
                            onClick={() => {
                              setGameState(prev => ({ ...prev, currentLevel: l.id }));
                              setView('play');
                            }}
                            className={`aspect-square rounded-3xl flex flex-col items-center justify-center relative transition-all active:scale-95 active:border-b-2 border-b-8 shadow-lg ${
                              isLocked ? 'bg-slate-100 border-slate-200' : bgColor
                            }`}
                          >
                            <div className={`flex-1 flex flex-col items-center justify-center p-2 pt-6 ${isLocked ? 'opacity-40 grayscale' : 'opacity-100'}`}>
                               <LevelThumbnail level={l} size={85} color={isLocked ? "#94a3b8" : "#FFFFFF"} strokeWidth={7} />
                               <span className={`text-[11px] font-black mt-2 italic uppercase leading-none text-center px-1 tracking-tight ${isLocked ? 'text-slate-400' : 'text-white/90'}`}>
                                 {subName}
                               </span>
                            </div>
                            
                            {isLocked && (
                               <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                  <div className="bg-white/80 rounded-full p-1.5 shadow-sm">
                                    <Lock size={16} className="text-slate-400" />
                                  </div>
                               </div>
                            )}

                            {!isLocked && (
                              <div className="absolute top-1 right-1 bg-white/30 px-1.5 py-0.5 rounded-lg border border-white/50 backdrop-blur-sm">
                                <span className="text-[9px] font-black text-white leading-none whitespace-nowrap">+{selectedPack * 100}</span>
                              </div>
                            )}
                          </button>
                        );
                      });
                    })()}
                  </div>
                </div>

                <div className="flex justify-center gap-12 py-6 border-t-4 border-slate-100 mt-auto bg-slate-50 rounded-b-[32px]">
                   <button 
                     onClick={() => {
                       setGameState(prev => ({ ...prev, currentLevel: Math.min(prev.unlockedLevels, LEVELS.length) }));
                       setView('play');
                     }}
                     className="w-14 h-14 rounded-2xl bg-[#4186F0] flex items-center justify-center text-white shadow-[0_4px_0_#2B5EA0] active:translate-y-1 active:shadow-none transition-all"
                   >
                     <Play size={28} fill="currentColor" className="ml-1" />
                   </button>
                   <button 
                     onClick={() => {
                       if (window.confirm('Are you sure you want to reset all game progress? This cannot be undone.')) {
                         const initialState = {
                           currentLevel: 1,
                           unlockedLevels: 1,
                           coins: 100,
                           unlockedThemes: ['pink', 'purple', 'green', 'peach', 'lime'],
                           currentTheme: 'pink',
                           bestTimes: {}
                         };
                         setGameState(initialState);
                         setSelectedPack(1);
                         localStorage.setItem('oneLine_state', JSON.stringify(initialState));
                       }
                     }}
                     className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center text-slate-400 border-2 border-slate-200 shadow-[0_4px_0_#E2E8F0] active:translate-y-1 active:shadow-none transition-all"
                   >
                     <RotateCcw size={24} />
                   </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {view === 'themes' && (
          <motion.div 
            key="themes" 
            initial={{ opacity: 0, scale: 0.95 }} 
            animate={{ opacity: 1, scale: 1 }} 
            exit={{ opacity: 0, scale: 1.05 }} 
            className="flex flex-col h-[100dvh] bg-slate-50"
          >
            <div className="flex items-center justify-between px-6 pt-8 pb-4">
              <button 
                onClick={() => setView('play')}
                className="w-12 h-12 bg-white text-slate-500 rounded-2xl shadow-[0_4px_0_#CBD5E0] flex items-center justify-center border-4 border-[#E2E8F0]"
              >
                <ChevronLeft size={28} />
              </button>
              <h1 className="text-3xl font-black text-slate-800 italic uppercase">Themes</h1>
              <div className="w-12" />
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <div className="grid grid-cols-2 gap-6">
                {Object.entries(THEMES).map(([id, t]) => (
                  <button
                    key={id}
                    onClick={() => setGameState(s => ({ ...s, currentTheme: id as any }))}
                    className={`relative p-1 rounded-[40px] transition-all transform active:scale-95 ${
                      gameState.currentTheme === id 
                        ? 'bg-blue-500 scale-105 shadow-xl z-10' 
                        : 'bg-white shadow-lg'
                    }`}
                  >
                    <div className={`rounded-[36px] p-6 flex flex-col items-center gap-4 ${t.bg} border-x-4 border-b-4 border-black/10`}>
                      <div className="w-14 h-14 rounded-full bg-white/30 flex items-center justify-center border-2 border-white/50 backdrop-blur-sm">
                        <Palette className="text-white" />
                      </div>
                      <span className="text-white font-black uppercase text-sm tracking-widest">{id}</span>
                      
                      {gameState.currentTheme === id && (
                        <div className="absolute top-2 right-2 bg-blue-500 text-white p-1.5 rounded-full shadow-lg border-2 border-white">
                          <Sun size={14} fill="currentColor" />
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
            
            <div className="p-8 pb-12">
               <button 
                 onClick={() => setView('play')}
                 className="w-full py-5 rounded-[30px] bg-[#1CB0F6] text-white border-b-8 border-[#168ECA] text-2xl font-black shadow-xl active:translate-y-2 active:border-b-0 transition-all uppercase italic"
               >
                 Confirm
               </button>
            </div>
          </motion.div>
        )}

        {view === 'your-draw' && (
          <motion.div 
            key="your-draw" 
            initial={{ opacity: 0, x: 100 }} 
            animate={{ opacity: 1, x: 0 }} 
            exit={{ opacity: 0, x: -100 }} 
            className="flex flex-col h-[100dvh] bg-slate-50"
          >
            <div className="flex items-center justify-between px-6 pt-6 sm:pt-8 pb-4 shrink-0">
              <button 
                onClick={() => setView('menu')}
                className="w-10 h-10 sm:w-12 sm:h-12 bg-white text-slate-500 rounded-2xl shadow-[0_4px_0_#CBD5E0] flex items-center justify-center border-4 border-[#E2E8F0]"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-800 italic uppercase tracking-tight">Magic Draw</h1>
              <div className="w-10" />
            </div>

            <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-4 flex flex-col items-center justify-center gap-6 sm:gap-12">
              <div className="w-24 h-24 sm:w-32 sm:h-32 bg-[#FFC500] rounded-full flex items-center justify-center text-white shadow-2xl border-4 border-white animate-bounce shrink-0">
                <Sparkles size={40} fill="currentColor" />
              </div>

            <div className="w-full text-center space-y-2 sm:space-y-4">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-800 uppercase italic leading-tight">Sketch Anything</h2>
                <p className="text-sm sm:text-base text-slate-500 font-bold leading-tight">Tell me what to draw, and I'll create a step-by-step challenge for you!</p>
              </div>

              <div className="w-full space-y-4 sm:space-y-6">
                <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 mb-2">
                  {['Star', 'Sun', 'Heart', 'Moon', 'Tree', 'House', 'Cloud', 'Cat', 'Sword'].map(s => (
                    <button
                      key={s}
                      onClick={() => setPrompt(s)}
                      className="px-3 py-1.5 bg-white text-slate-500 rounded-full text-xs font-bold border-2 border-slate-100 shadow-sm active:scale-95 transition-all focus:border-blue-300"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="relative group">
                  <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g. A tiny star..."
                    disabled={isGenerating}
                    className={`w-full py-5 sm:py-6 px-6 sm:px-8 rounded-[25px] sm:rounded-[30px] bg-white border-4 text-lg sm:text-xl font-bold text-slate-800 placeholder:text-slate-300 shadow-xl focus:outline-none transition-all placeholder:italic ${
                      prompt.length > 0 && prompt.length < 25
                        ? 'border-blue-300 ring-4 ring-blue-100'
                        : 'border-slate-100 focus:border-blue-400'
                    }`}
                  />
                  {prompt.length > 0 && prompt.length < 25 && (
                    <div className="absolute -top-2 left-6 bg-blue-500 text-white text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-widest shadow-lg animate-pulse">
                      Step-by-Step Magic
                    </div>
                  )}
                </div>

                  {isGenerating ? (
                    <div className="flex flex-col w-full gap-4">
                      <div className="w-full py-5 sm:py-6 rounded-[30px] sm:rounded-[35px] text-white text-xl sm:text-2xl font-black shadow-2xl transition-all flex flex-col items-center justify-center gap-1 uppercase italic bg-slate-400 border-b-0 cursor-not-allowed translate-y-2">
                        <div className="flex items-center gap-3">
                          <RefreshCw className="animate-spin" size={24} />
                          CREATING...
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button 
                      disabled={!prompt.trim()}
                      onClick={generateMagicPuzzles}
                      className={`w-full py-5 sm:py-6 rounded-[30px] sm:rounded-[35px] text-white text-xl sm:text-2xl font-black shadow-2xl transition-all flex items-center justify-center gap-4 uppercase italic bg-[#FFC500] border-b-8 border-[#C99B00] active:translate-y-2 active:border-b-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        prompt.length > 0 && prompt.length < 25 ? 'bg-gradient-to-r from-[#FFC500] to-orange-400' : ''
                      }`}
                    >
                      {prompt.length > 0 && prompt.length < 25 ? (
                        <>
                          <Sparkles size={24} fill="currentColor" /> DRAW IT NOW
                        </>
                      ) : (
                        <>
                          <Zap size={24} fill="currentColor" /> MAGIC DRAW
                        </>
                      )}
                    </button>
                  )}
              </div>

              <div className="flex items-center gap-2 text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-auto pb-6 sm:pb-8">
                 <Zap size={12} fill="currentColor" className="text-yellow-400" /> Powered by AI MAGIC
              </div>
            </div>
          </motion.div>
        )}
        {view === 'complete' && (
          <motion.div 
            key="complete"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center h-[100dvh] bg-gradient-to-br from-green-400 to-green-600 p-8 text-center"
          >
            <div className="w-40 h-40 bg-white rounded-full flex items-center justify-center text-green-500 shadow-2xl mb-8 border-8 border-white/30">
               <Trophy size={80} fill="currentColor" />
            </div>

            <h1 className="text-5xl font-black text-white italic uppercase tracking-tighter mb-2">MAGIC COMPLETE!</h1>
            <p className="text-white/80 font-bold uppercase tracking-widest mb-12">Amazing Artistic Talent</p>

            <div className="flex flex-wrap justify-center gap-3 mb-12">
               {magicSteps.map((l, i) => (
                 <motion.div 
                   key={i}
                   initial={{ scale: 0, rotate: -20 }}
                   animate={{ scale: 1, rotate: 0 }}
                   transition={{ delay: i * 0.1 }}
                   className="w-16 h-20 bg-white rounded-2xl flex items-center justify-center text-4xl font-black text-blue-500 shadow-xl border-b-8 border-slate-200"
                 >
                   {l.length > 2 ? '✨' : l}
                 </motion.div>
               ))}
            </div>

            <div className="w-full max-w-xs space-y-4">
              <button 
                onClick={() => {
                  setView('your-draw');
                  setIsNameMode(false);
                  setPrompt('');
                }}
                className="w-full py-6 rounded-[35px] bg-[#FFC500] border-b-8 border-[#C99B00] text-white text-2xl font-black shadow-2xl active:translate-y-2 active:border-b-0"
              >
                DRAW AGAIN
              </button>
              <button 
                onClick={() => {
                  setView('menu');
                  setIsNameMode(false);
                }}
                className="w-full text-white/60 font-bold hover:text-white transition-colors"
              >
                Back to Title
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Modal Overlay (for Settings) */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm"
            onClick={(e) => e.target === e.currentTarget && setSettingsOpen(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] w-full max-w-sm flex flex-col p-8 border-t-8 border-blue-500 shadow-2xl"
            >
              <h2 className="text-3xl font-black text-slate-800 uppercase italic mb-6">Settings</h2>
              
              <div className="space-y-4 mb-8">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                  <span className="font-bold text-slate-600">Sound Effects</span>
                  <div className="w-12 h-6 bg-green-500 rounded-full relative p-1 transition-all">
                    <div className="w-4 h-4 bg-white rounded-full ml-auto" />
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                  <span className="font-bold text-slate-600">Haptics</span>
                  <div className="w-12 h-6 bg-green-500 rounded-full relative p-1 transition-all">
                    <div className="w-4 h-4 bg-white rounded-full ml-auto" />
                  </div>
                </div>
              </div>

              <div className="text-center space-y-2 mb-8">
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest leading-loose">
                  OneLine: Path Puzzle v1.0.0<br/>
                  Made with AI Magic
                </p>
                <div className="text-sm font-bold text-blue-500 underline uppercase tracking-tight block cursor-pointer">Privacy Policy</div>
              </div>

              <button 
                onClick={() => {
                  vibrate();
                  setSettingsOpen(false);
                }}
                className="w-full py-4 rounded-[30px] bg-slate-100 text-slate-500 font-black text-xl uppercase active:scale-95 transition-all shadow-lg"
              >
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPackComplete !== null && (
          <PackCompleteOverlay 
            packId={showPackComplete} 
            onContinue={() => {
              const nextLevel = gameState.currentLevel + 1;
              setShowPackComplete(null);
              setGameState(prev => ({ ...prev, currentLevel: Math.min(nextLevel, LEVELS.length) }));
              setView('levels');
              if (showPackComplete !== null && showPackComplete < LEVEL_CONFIG.length) {
                setSelectedPack(showPackComplete + 1);
              }
            }} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}
