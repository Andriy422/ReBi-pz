// INFRASTRUCTURE: допоміжні функції для побудови SQL.

// snake_case -> camelCase для ключів рядка
const camel = (s) => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
const camelRow = (row) => {
  if (!row) return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) out[camel(k)] = v;
  return out;
};
const camelRows = (rows) => rows.map(camelRow);

/**
 * Будує "a = $1, b = $2" лише для переданих (не undefined) полів.
 * fields: { camelName: 'snake_column' }
 */
function buildSet(fields, data, startIndex = 1) {
  const sets = [];
  const values = [];
  for (const [name, column] of Object.entries(fields)) {
    if (data[name] !== undefined) {
      values.push(data[name]);
      sets.push(`${column} = $${startIndex + values.length - 1}`);
    }
  }
  return { sets, values };
}

module.exports = { camelRow, camelRows, buildSet };
