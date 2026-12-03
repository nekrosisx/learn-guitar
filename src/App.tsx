import { ChartColumn, House, Route as RouteIcon, Settings as SettingsIcon, SlidersHorizontal } from 'lucide-react';
import { content, validate } from './content';
import { Home } from './pages/Home';
import { Path } from './pages/Path';
import { LessonPage } from './pages/Lesson';
import { Tools } from './pages/Tools';
import { Log } from './pages/Log';
import { Settings } from './pages/Settings';
import { useEffect } from 'react';
import { href, useRoute } from './router';
import { Toaster } from './ui/toast';

const TABS = [
  { id: 'home', label: 'Home', Icon: House },
  { id: 'path', label: 'Path', Icon: RouteIcon },
  { id: 'tools', label: 'Tools', Icon: SlidersHorizontal },
  { id: 'log', label: 'Log', Icon: ChartColumn },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
];

const NARROW = new Set(['lesson', 'settings']);

export function App() {
  const route = useRoute();
  const [rawPage = 'home', arg] = route.path;
  const page = rawPage === 'today' ? 'home' : rawPage;
  useEffect(() => {
    if (rawPage === 'today') window.location.replace(href('home')); // old link
  }, [rawPage]);
  const errors = validate(content).filter((p) => p.level === 'error');

  let view;
  switch (page) {
    case 'path':
      view = <Path stage={route.query.get('stage')} />;
      break;
    case 'lesson':
      view = <LessonPage id={arg ?? ''} step={route.query.get('step')} />;
      break;
    case 'tools':
      view = <Tools tool={arg} query={route.query} />;
      break;
    case 'log':
      view = <Log />;
      break;
    case 'settings':
      view = <Settings />;
      break;
    default:
      view = <Home />;
  }
  const active = page === 'lesson' ? 'path' : TABS.some((t) => t.id === page) ? page : 'home';
  const nav = (cls?: string) =>
    TABS.map(({ id, label, Icon }) => (
      <a key={id} href={href(id)} className={active === id ? 'active' : cls} aria-current={active === id ? 'page' : undefined}>
        <Icon aria-hidden="true" strokeWidth={active === id ? 2.3 : 1.9} />
        <span>{label}</span>
      </a>
    ));

  return (
    <div className="app">
      <aside className="sidebar">
        <a className="brand" href={href('home')}>
          <img src="icon.svg" alt="" />
          Learn Guitar
        </a>
        <nav aria-label="Main">{nav()}</nav>
        <div className="spacer" />
        <div className="side-foot">Free, works offline.</div>
      </aside>
      <div className="main">
        <main key={route.path.join('/')} className={'page page-enter' + (NARROW.has(page) ? '' : ' wide')}>
          {import.meta.env.DEV && errors.length > 0 && (
            <details className="notice">
              <summary>{errors.length} content problems (dev only)</summary>
              <ul>{errors.map((e, i) => <li key={i}>{e.file ? e.file + ': ' : ''}{e.message}</li>)}</ul>
            </details>
          )}
          {view}
        </main>
      </div>
      <nav className="tabbar" aria-label="Main">{nav()}</nav>
      <Toaster />
    </div>
  );
}
