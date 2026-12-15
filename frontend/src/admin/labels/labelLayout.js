export const calculateSymbolLayout = (symbols, width, requestedScale = 1) => {
  const safeWidth = Number(width);
  const safeScale = Number(requestedScale);
  if (!Array.isArray(symbols) || symbols.length === 0 ||
      !Number.isFinite(safeWidth) || safeWidth <= 0 ||
      !Number.isFinite(safeScale) || safeScale <= 0) {
    return { columns: 0, rows: 0, cellWidth: 0, gap: 0, scale: 0, rowStep: 0, height: 0 };
  }

  const scale = Math.min(safeScale, safeWidth / 8);
  const gap = 2 * scale;
  const minCellWidth = 8 * scale;
  const columns = Math.max(
    1,
    Math.min(symbols.length, Math.floor((safeWidth + gap) / (minCellWidth + gap)))
  );
  const cellWidth = Math.min(
    16 * scale,
    (safeWidth - gap * (columns - 1)) / columns
  );
  const rows = Math.ceil(symbols.length / columns);
  const rowHeight = 8.5 * scale;
  const rowGap = 1.5 * scale;

  return {
    columns,
    rows,
    cellWidth,
    gap,
    scale,
    rowStep: rowHeight + rowGap,
    height: rows * rowHeight + (rows - 1) * rowGap
  };
};
