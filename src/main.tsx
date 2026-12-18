import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ToastProvider } from './components/ui';
import { ersterStart } from './db';
import './styles.css';

/** Zeigt Fehler sichtbar an statt einer weißen Seite. */
function fehlerAnzeigen(text: string) {
  const el = document.getElementById('fehler') ?? document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'fehler' }));
  el.textContent = `Fehler in der HundeApp:\n${text}`;
  el.setAttribute(
    'style',
    'position:fixed;left:0;right:0;bottom:0;z-index:999;margin:0;padding:12px 16px;background:#c0392b;color:#fff;font:13px/1.4 monospace;white-space:pre-wrap',
  );
}
window.addEventListener('error', (e) => fehlerAnzeigen(String(e.message)));
window.addEventListener('unhandledrejection', (e) => fehlerAnzeigen(String((e.reason as Error)?.message ?? e.reason)));

class Fehlergrenze extends Component<{ children: ReactNode }, { fehler?: Error }> {
  state: { fehler?: Error } = {};
  static getDerivedStateFromError(fehler: Error) {
    return { fehler };
  }
  render() {
    if (this.state.fehler)
      return (
        <div className="leer">
          <div className="leer-icon">😿</div>
          <p>Da ist etwas schiefgelaufen.</p>
          <pre className="klein-text">{this.state.fehler.message}</pre>
          <button className="btn primaer" onClick={() => location.reload()}>
            Neu laden
          </button>
        </div>
      );
    return this.props.children;
  }
}

ersterStart()
  .catch((e) => fehlerAnzeigen(`Datenbank konnte nicht geöffnet werden (${(e as Error).message}). Privater Modus?`))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <Fehlergrenze>
        <ToastProvider>
          <App />
        </ToastProvider>
      </Fehlergrenze>,
    );
  });
