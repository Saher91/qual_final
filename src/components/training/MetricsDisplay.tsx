import React from 'react';
import { motion } from 'framer-motion';
import { Target, Clock, Crosshair, Zap } from 'lucide-react';
import { TrainingMetrics } from '../../types/training';

interface MetricsDisplayProps {
  metrics: TrainingMetrics;
}

const MetricsDisplay: React.FC<MetricsDisplayProps> = ({ metrics }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="grid grid-cols-2 md:grid-cols-4 gap-4"
    >
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-lg">
        <div className="flex items-center space-x-2 mb-2">
          <Target className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          <span className="text-gray-600 dark:text-gray-400">Accuracy</span>
        </div>
        <div className="text-2xl font-bold text-gray-900 dark:text-white">
          {metrics.accuracy.toFixed(1)}%
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-lg">
        <div className="flex items-center space-x-2 mb-2">
          <Clock className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          <span className="text-gray-600 dark:text-gray-400">Reaction Time</span>
        </div>
        <div className="text-2xl font-bold text-gray-900 dark:text-white">
          {metrics.reactionTime.toFixed(0)}ms
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-lg">
        <div className="flex items-center space-x-2 mb-2">
          <Crosshair className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          <span className="text-gray-600 dark:text-gray-400">Precision</span>
        </div>
        <div className="text-2xl font-bold text-gray-900 dark:text-white">
          {metrics.precision.toFixed(1)}%
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-lg">
        <div className="flex items-center space-x-2 mb-2">
          <Zap className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          <span className="text-gray-600 dark:text-gray-400">Flick Accuracy</span>
        </div>
        <div className="text-2xl font-bold text-gray-900 dark:text-white">
          {metrics.flickAccuracy.toFixed(1)}%
        </div>
      </div>
    </motion.div>
  );
};

export default MetricsDisplay;