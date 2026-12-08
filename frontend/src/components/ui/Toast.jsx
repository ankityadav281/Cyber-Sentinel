import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CheckCircleIcon, XCircleIcon, AlertTriangleIcon, InfoIcon, XIcon } from './Icons';

const ToastContext = createContext(null);

function playAlertBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch (_) {}
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('cs_alert_sound') === 'true');

  useEffect(() => {
    localStorage.setItem('cs_alert_sound', soundEnabled ? 'true' : 'false');
  }, [soundEnabled]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message, options = {}) => {
    const { type = 'info', title = null, duration = 4500, critical = false } =
      typeof options === 'string' ? { type: options } : options;
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    setToasts((prev) => [...prev.slice(-4), { id, type, title, message }]);

    if (critical && soundEnabled) {
      playAlertBeep();
    }

    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }, [dismiss, soundEnabled]);

  const icons = {
    success: <CheckCircleIcon size={16} style={{ color: 'var(--cs-success)', flexShrink: 0, marginTop: 2 }} />,
    error: <XCircleIcon size={16} style={{ color: 'var(--cs-danger)', flexShrink: 0, marginTop: 2 }} />,
    warning: <AlertTriangleIcon size={16} style={{ color: 'var(--cs-warning)', flexShrink: 0, marginTop: 2 }} />,
    info: <InfoIcon size={16} style={{ color: 'var(--cs-info)', flexShrink: 0, marginTop: 2 }} />,
  };

  return (
    <ToastContext.Provider value={{ toast, dismiss, soundEnabled, setSoundEnabled, toggleSound: () => setSoundEnabled((s) => !s) }}>
      {children}
      <div className="cs-toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div key={t.id} className="cs-toast" role="status">
            {icons[t.type] || icons.info}
            <div style={{ flex: 1, minWidth: 0 }}>
              {t.title && <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 2 }}>{t.title}</div>}
              <div style={{ color: 'var(--cs-text-muted)', wordBreak: 'break-word' }}>{t.message}</div>
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              style={{ background: 'transparent', border: 'none', color: 'var(--cs-text-faint)', cursor: 'pointer', padding: 2 }}
            >
              <XIcon size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toast: () => {},
      dismiss: () => {},
      soundEnabled: false,
      toggleSound: () => {},
    };
  }
  return ctx;
}
