import { createRoot } from 'react-dom/client';
import { MotionConfig as MotionConfigReact } from 'motion/react';
import { MotionConfig as MotionConfigFramer } from 'framer-motion';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <MotionConfigReact reducedMotion="user">
    <MotionConfigFramer reducedMotion="user">
      <App />
    </MotionConfigFramer>
  </MotionConfigReact>
);
