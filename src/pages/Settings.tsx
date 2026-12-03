import { Download, FlaskConical, Moon, Smartphone, Sun, SunMoon, Trash2, WifiOff } from 'lucide-react';
import { setOpenAll, useOpenAll } from '../progress/openAll';
import { resetProgress } from '../progress/store';
import { PageHeader, toast, usePwa, useTheme, type ThemePref } from '../ui';

const THEMES: { id: ThemePref; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export function Settings() {
  const { pref, setPref } = useTheme();
  const { canInstall, installed, offlineReady, promptInstall } = usePwa();
  const ios = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
  const openAll = useOpenAll();
  const ThemeIcon = pref === 'dark' ? Moon : pref === 'light' ? Sun : SunMoon;

  return (
    <>
      <PageHeader title="Settings" />

      <div className="section-title"><h2>Appearance</h2></div>
      <ul className="list">
        <li>
          <div className="list-row">
            <ThemeIcon className="row-icon" aria-hidden="true" />
            <span className="grow"><span className="title">Theme</span></span>
          </div>
          <div className="seg-wrap">
            <div className="segmented" role="group" aria-label="Theme">
              {THEMES.map((t) => (
                <button key={t.id} aria-pressed={pref === t.id} onClick={() => setPref(t.id)}>{t.label}</button>
              ))}
            </div>
          </div>
        </li>
      </ul>

      <div className="section-title"><h2>Lessons</h2></div>
      <ul className="list">
        <li>
          <div className="list-row">
            <FlaskConical className="row-icon" aria-hidden="true" />
            <span className="grow">
              <span className="title">Open all lessons</span>
              <span className="sub">For trying things out. Every lesson and stage check opens, in any order. Your usual path is not changed.</span>
            </span>
            <label className="switch" aria-label="Open all lessons">
              <input type="checkbox" role="switch" checked={openAll} onChange={(e) => setOpenAll(e.target.checked)} />
            </label>
          </div>
        </li>
      </ul>

      <div className="section-title"><h2>App</h2></div>
      <ul className="list">
        <li>
          <div className="list-row">
            <Download className="row-icon" aria-hidden="true" />
            <span className="grow">
              <span className="title">Install app</span>
              <span className="sub">
                {installed ? 'Already installed on this device.'
                  : canInstall ? 'Add it to your home screen or desktop.'
                  : ios ? 'Tap Share, then Add to Home Screen.'
                  : 'Use your browser menu and choose Install app.'}
              </span>
            </span>
            {canInstall && !installed && (
              <button className="primary sm" onClick={() => void promptInstall()}>Install</button>
            )}
          </div>
        </li>
        <li>
          <div className="list-row">
            {offlineReady ? <Smartphone className="row-icon" aria-hidden="true" /> : <WifiOff className="row-icon" aria-hidden="true" />}
            <span className="grow">
              <span className="title">Offline</span>
              <span className="sub">{offlineReady ? 'Ready. The app works without internet.' : 'Not ready yet. Open the app once with internet.'}</span>
            </span>
            <span className={`badge ${offlineReady ? 'ok' : ''}`}>{offlineReady ? 'Ready' : 'Not yet'}</span>
          </div>
        </li>
      </ul>

      <div className="section-title"><h2>Your data</h2></div>
      <ul className="list">
        <li>
          <div className="list-row">
            <Trash2 className="row-icon" aria-hidden="true" />
            <span className="grow">
              <span className="title">Erase all progress</span>
              <span className="sub">Deletes your practice history, finished lessons and checks on this device.</span>
            </span>
            <button
              className="danger"
              onClick={() => {
                if (confirm('Erase all your practice history and progress on this device?')) {
                  void resetProgress().then(() => toast('Progress erased'));
                }
              }}
            >Erase</button>
          </div>
        </li>
      </ul>

      <div className="section-title"><h2>About</h2></div>
      <p className="meta">Free and open. Your practice data stays on this device.</p>
    </>
  );
}
