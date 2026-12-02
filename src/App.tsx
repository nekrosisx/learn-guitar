import { content, validate } from './content';
import { Today } from './pages/Today';
import { Path } from './pages/Path';
import { LessonPage } from './pages/Lesson';
import { Tools } from './pages/Tools';
import { Log } from './pages/Log';
import { href, useRoute } from './router';

const TABS = [
  { id: 'today', label: 'Today', icon: '●' },
  { id: 'path', label: 'Path', icon: '↗' },
  { id: 'tools', label: 'Tools', icon: '♪' },
  { id: 'log', label: 'Log', icon: '≡' },
];

export function App() {
  const route = useRoute();
  const [page = 'today', arg] = route.path;
  const errors = validate(content).filter((p) => p.level === 'error');

  let view;
  switch (page) {
    case 'path':
      view = <Path />;
      break;
    case 'lesson':
      view = <LessonPage id={arg ?? ''} />;
      break;
    case 'tools':
      view = <Tools tool={arg ?? 'tuner'} query={route.query} />;
      break;
    case 'log':
      view = <Log />;
      break;
    default:
      view = <Today />;
  }
  const active = page === 'lesson' ? 'path' : page;

  return (
    <div className="app">
      <main className="page">
        {import.meta.env.DEV && errors.length > 0 && (
          <details className="notice">
            <summary>{errors.length} content problems (dev only)</summary>
            <ul>{errors.map((e, i) => <li key={i}>{e.file ? e.file + ': ' : ''}{e.message}</li>)}</ul>
          </details>
        )}
        {view}
      </main>
      <nav className="tabs" aria-label="Main">
        {TABS.map((t) => (
          <a key={t.id} href={href(t.id)} className={active === t.id ? 'active' : ''} aria-current={active === t.id ? 'page' : undefined}>
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
