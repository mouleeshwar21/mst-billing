import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {
  applyThemeToDocument,
  getStoredThemeId,
  getStoredGlassMode,
  getStoredDensityMode,
} from './utils/themes';

applyThemeToDocument(getStoredThemeId(), getStoredGlassMode(), getStoredDensityMode());

createRoot(document.getElementById('root')!).render(<App />);
