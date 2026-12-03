import { useEffect, useRef } from 'react';
import { SVGuitarChord } from 'svguitar';
import { content } from '../content';
import type { ChordShape } from '../content';
import { useTheme } from '../ui/theme';

export function drawChord(el: HTMLElement, name: string, shape: ChordShape, color: string, bg = '#fff') {
  el.innerHTML = '';
  const played = shape.frets.filter((f) => f > 0);
  const min = played.length ? Math.min(...played) : 1;
  const max = played.length ? Math.max(...played) : 1;
  const position = max > 4 ? min : 1;
  const offset = position > 1 ? position - 1 : 0;
  const fingers: [number, number | 'x', string?][] = shape.frets.map((f, i) => {
    const string = 6 - i; // svguitar: string 6 is the leftmost (low E)
    if (f < 0) return [string, 'x'];
    if (f === 0) return [string, 0];
    const finger = shape.fingers?.[i];
    return [string, f - offset, finger ? String(finger) : undefined];
  });
  const chart = new SVGuitarChord(el).chord({
    title: name,
    position,
    fingers,
    barres: shape.barre
      ? [{ fromString: 7 - Math.min(shape.barre.from, shape.barre.to) , toString: 7 - Math.max(shape.barre.from, shape.barre.to), fret: shape.barre.fret - offset }]
      : [],
  });
  chart.configure({ strings: 6, frets: 4, color, titleColor: color, backgroundColor: 'transparent', fingerTextColor: bg, fontFamily: 'inherit', titleFontSize: 40, tuning: [] });
  chart.draw();
  el.querySelector('svg')?.setAttribute('role', 'img');
  el.querySelector('svg')?.setAttribute('aria-label', `${name} chord diagram`);
}

export function ChordDiagram({ name, small }: { name: string; small?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { resolved } = useTheme();
  const shape = content.chords[name];
  useEffect(() => {
    if (!ref.current || !shape) return;
    const root = getComputedStyle(document.documentElement);
    const color = root.getPropertyValue('--text').trim() || getComputedStyle(ref.current).color;
    const bg = root.getPropertyValue('--surface').trim() || '#fff';
    try {
      drawChord(ref.current, name, shape, color, bg);
    } catch {
      ref.current.textContent = name;
    }
  }, [name, shape, resolved]);
  if (!shape) return <div className="chord missing">Unknown chord: {name}</div>;
  return <div ref={ref} className={'chord' + (small ? ' small' : '')} />;
}
