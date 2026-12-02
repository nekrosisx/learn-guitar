// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { drawChord } from '../src/components/ChordDiagram';

(SVGElement.prototype as unknown as { getBBox: () => object }).getBBox = () => ({ x: 0, y: 0, width: 10, height: 10 });

describe('chord diagram', () => {
  it('draws an svg for open and barre chords', () => {
    for (const shape of [
      { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3] },
      { frets: [-1, -1, 3, 2, 1, 1], fingers: [0, 0, 3, 2, 1, 1], barre: { fret: 1, from: 1, to: 2 } },
      { frets: [1, 3, 3, 2, 1, 1], barre: { fret: 1, from: 1, to: 6 } },
      { frets: [-1, 7, 9, 9, 8, 7], barre: { fret: 7, from: 1, to: 5 } },
    ]) {
      const el = document.createElement('div');
      drawChord(el, 'X', shape, '#000');
      expect(el.querySelector('svg')).not.toBeNull();
    }
  });
});
