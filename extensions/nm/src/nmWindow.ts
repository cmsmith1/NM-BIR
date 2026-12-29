/**
 * Upper and lower window levels for NM.
 *
 * Informative RAD TF-1x E.5.1 (not a normative formula, but the one the
 * profile points at for storage) is:
 *   width  = upper - lower
 *   center = (upper + lower) / 2
 * Cornerstone's default LINEAR LUT uses a different DICOM formula, so the
 * display path sets `voiRange` directly. These two functions are the
 * translation used if the levels are later stored as Window Width and
 * Window Center.
 *
 * `scaleNmWindowsProportionally` is the cardiac worked example in TF-2
 * 4.16.4.2.2.3.7. The general group control does not call it. Cardiac
 * display is a later phase.
 */

export type NmWindow = { lower: number; upper: number };

export function windowToCenterWidth(window: NmWindow): {
  windowWidth: number;
  windowCenter: number;
} {
  return {
    windowWidth: window.upper - window.lower,
    windowCenter: (window.upper + window.lower) / 2,
  };
}

export function centerWidthToWindow(windowCenter: number, windowWidth: number): NmWindow {
  return {
    lower: windowCenter - windowWidth / 2,
    upper: windowCenter + windowWidth / 2,
  };
}

export function isUsableNmWindow(window: NmWindow): boolean {
  return (
    Number.isFinite(window.lower) && Number.isFinite(window.upper) && window.upper >= window.lower
  );
}

/**
 * Same fractional change of each window's own span.
 * Stress (0,120) with a 10% background subtraction becomes (12,120).
 * Rest (0,50) becomes (5,50).
 */
export function scaleNmWindowsProportionally(
  sourceBefore: NmWindow,
  sourceAfter: NmWindow,
  others: NmWindow[]
): NmWindow[] {
  const span = sourceBefore.upper - sourceBefore.lower;
  if (!Number.isFinite(span) || span === 0) {
    return others.map(other => ({ lower: other.lower, upper: other.upper }));
  }
  const lowerFraction = (sourceAfter.lower - sourceBefore.lower) / span;
  const upperFraction = (sourceAfter.upper - sourceBefore.upper) / span;
  return others.map(other => {
    const otherSpan = other.upper - other.lower;
    return {
      lower: other.lower + lowerFraction * otherSpan,
      upper: other.upper + upperFraction * otherSpan,
    };
  });
}

export type NmWindowViewport = { viewportId: string; nm: boolean };

/**
 * Group off: the active viewport only.
 * Group on: every NM viewport, and only when the active viewport is NM.
 */
export type NmScalarRange = { min: number; max: number };

/**
 * Slider ends cover the image counts and the current window. A window that
 * already sits outside the image range stays reachable.
 */
export function nmWindowSliderBounds(
  scalar: NmScalarRange | undefined,
  window: NmWindow
): NmScalarRange {
  const values = [window.lower, window.upper];
  if (scalar && Number.isFinite(scalar.min) && Number.isFinite(scalar.max)) {
    values.push(scalar.min, scalar.max);
  }
  const finite = values.filter(value => Number.isFinite(value));
  if (!finite.length) {
    return { min: 0, max: 1 };
  }
  let min = Math.min(...finite);
  let max = Math.max(...finite);
  if (min === max) {
    max = min + 1;
  }
  return { min, max };
}

export function nmWindowSliderStep(bounds: NmScalarRange): number {
  const span = bounds.max - bounds.min;
  if (!Number.isFinite(span) || span <= 0) {
    return 1;
  }
  return span > 100 ? 1 : Math.max(span / 200, 0.01);
}

export function planNmWindowTargets(
  group: boolean,
  activeViewportId: string | undefined,
  viewports: NmWindowViewport[]
): string[] {
  if (!activeViewportId) {
    return [];
  }
  if (!group) {
    return [activeViewportId];
  }
  const active = viewports.find(viewport => viewport.viewportId === activeViewportId);
  if (!active?.nm) {
    return [activeViewportId];
  }
  return viewports.filter(viewport => viewport.nm).map(viewport => viewport.viewportId);
}
