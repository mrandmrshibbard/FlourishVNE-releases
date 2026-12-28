function storeSegment(id) {
  const segment = String(id || '').replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!segment || /^\.+$/.test(segment) || segment.endsWith('.') || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(segment)) {
    throw new Error('Unknown project storage.');
  }
  return segment;
}
module.exports = { storeSegment };
