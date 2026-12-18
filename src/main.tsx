import { createRoot } from 'react-dom/client';
import App from './App';
import { ToastProvider } from './components/ui';
import { ersterStart } from './db';
import './styles.css';

ersterStart().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );
});
