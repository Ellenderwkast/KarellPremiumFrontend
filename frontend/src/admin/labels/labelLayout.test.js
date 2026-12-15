import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calculateSymbolLayout } from './labelLayout.js';

describe('label symbol layout', () => {
  it('wraps all compliance symbols in compact rows at narrow widths', () => {
    const layout = calculateSymbolLayout(['ce', 'fcc', 'ukca', 'weee', 'recycling'], 24);

    assert.equal(layout.columns, 2);
    assert.equal(layout.rows, 3);
    assert.ok(layout.height < 30);
    assert.ok(layout.columns * layout.rows >= 5);
  });

  it('uses a single responsive row when the label has enough width', () => {
    const layout = calculateSymbolLayout(['ce', 'fcc', 'ukca', 'weee', 'recycling'], 90);

    assert.equal(layout.rows, 1);
    assert.equal(layout.columns, 5);
    assert.ok(layout.cellWidth > 0);
  });
});
