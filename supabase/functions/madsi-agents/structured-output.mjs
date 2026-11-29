export function parseAgentOutput(raw) {
  if (typeof raw !== 'string' || !raw.trim()) throw new TypeError('Agent output must be a non-empty string');
  const text = raw.trim();
  const candidates = [text];
  const fenced = text.match(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i);
  if (fenced?.[1]) candidates.unshift(fenced[1].trim());
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch {
      // Try a bounded JSON-object extraction below.
    }
  }
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first >= 0 && last > first) {
    const parsed = JSON.parse(text.slice(first, last + 1));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  }
  throw new SyntaxError('Agent output did not contain a valid JSON object');
}
