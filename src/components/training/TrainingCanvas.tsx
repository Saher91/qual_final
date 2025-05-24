import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useTrainingStore } from '../../store/trainingStore';
import { TrainingMode } from '../../types/training';

interface TrainingCanvasProps {
  mode: TrainingMode;
  difficulty: string;
  onMetricsUpdate: (metrics: any) => void;
}

const TrainingCanvas: React.FC<TrainingCanvasProps> = ({ mode, difficulty, onMetricsUpdate }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { currentSession, updateMetrics } = useTrainingStore();

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size to match container
    const resizeCanvas = () => {
      const container = canvas.parentElement;
      if (container) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Training loop setup
    let animationFrameId: number;
    let targets: { x: number; y: number; radius: number; active: boolean }[] = [];
    let lastSpawnTime = 0;
    let hits = 0;
    let misses = 0;
    let startTime = Date.now();

    const spawnTarget = () => {
      const radius = difficulty === 'beginner' ? 20 : 15;
      const x = radius + Math.random() * (canvas.width - 2 * radius);
      const y = radius + Math.random() * (canvas.height - 2 * radius);
      targets.push({ x, y, radius, active: true });
    };

    const render = () => {
      if (!ctx) return;

      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw targets
      targets.forEach(target => {
        if (target.active) {
          ctx.beginPath();
          ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
          ctx.fillStyle = '#6366f1';
          ctx.fill();
          ctx.strokeStyle = '#4f46e5';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });

      // Update metrics
      const accuracy = hits / (hits + misses) * 100;
      const currentTime = Date.now();
      const elapsedTime = (currentTime - startTime) / 1000;

      updateMetrics({
        accuracy,
        targetsHit: hits,
        totalTargets: hits + misses,
        averageTimeToTarget: elapsedTime / (hits || 1)
      });

      // Spawn new targets periodically
      if (currentTime - lastSpawnTime > 1000) {
        spawnTarget();
        lastSpawnTime = currentTime;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    const handleClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      let hit = false;
      targets = targets.map(target => {
        if (!target.active) return target;

        const distance = Math.sqrt(
          Math.pow(x - target.x, 2) + Math.pow(y - target.y, 2)
        );

        if (distance <= target.radius) {
          hit = true;
          return { ...target, active: false };
        }
        return target;
      });

      if (hit) {
        hits++;
      } else {
        misses++;
      }
    };

    canvas.addEventListener('click', handleClick);
    render();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      canvas.removeEventListener('click', handleClick);
      cancelAnimationFrame(animationFrameId);
    };
  }, [mode, difficulty]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="w-full h-full bg-gray-900 rounded-lg overflow-hidden relative"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-crosshair"
      />
    </motion.div>
  );
};

export default TrainingCanvas;