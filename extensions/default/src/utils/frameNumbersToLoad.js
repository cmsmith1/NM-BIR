/**
 * 1-based frame numbers a multi-frame display set should load.
 *
 * `nmFrameNumbers` is set by the NM SOP class handler so one instance can
 * become several framesets. When it is absent, the result is every frame in
 * stored order, which is what the data sources did before this helper.
 *
 * @param {number|string} numberOfFrames
 * @param {number[]|undefined} requested
 * @returns {number[]}
 */
export function frameNumbersToLoad(numberOfFrames, requested) {
  const count = Number(numberOfFrames) || 1;
  if (!Array.isArray(requested) || requested.length === 0) {
    const all = [];
    for (let frame = 1; frame <= count; frame++) {
      all.push(frame);
    }
    return all;
  }

  return requested
    .map(frame => Number(frame))
    .filter(frame => Number.isInteger(frame) && frame >= 1 && frame <= count);
}
