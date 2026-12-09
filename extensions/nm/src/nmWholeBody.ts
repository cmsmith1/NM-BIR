/**
 * Whole-body display for General NM.
 *
 * Anterior and posterior are paired by view code. A frameset with no view
 * code stays on its detector number and is not part of the pair. The two
 * viewports are sized to the image matrix so a 256×1024 scan is not padded
 * out to a square.
 */

export type NmWholeBodySide = 'anterior' | 'posterior';

export function nmWholeBodySide(viewCode: string | undefined): NmWholeBodySide | undefined {
  const token = viewCode?.trim().toLowerCase();
  if (token === 'anterior' || token === 'ant') {
    return 'anterior';
  }
  if (token === 'posterior' || token === 'post') {
    return 'posterior';
  }
  return undefined;
}

export type NmWholeBodyCandidate = {
  id: string;
  imageType?: string;
  viewCode?: string;
  allFrames?: boolean;
};

export function planNmWholeBodyPair(
  candidates: NmWholeBodyCandidate[]
): { anteriorId: string; posteriorId: string } | undefined {
  const usable = candidates.filter(
    candidate => !candidate.allFrames && candidate.imageType === 'WHOLE BODY'
  );
  const anterior = usable.find(candidate => nmWholeBodySide(candidate.viewCode) === 'anterior');
  const posterior = usable.find(candidate => nmWholeBodySide(candidate.viewCode) === 'posterior');
  if (!anterior || !posterior) {
    return undefined;
  }
  return { anteriorId: anterior.id, posteriorId: posterior.id };
}

export type NmViewportBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * Two side-by-side boxes, each with the image's column/row aspect, centered
 * in the container and as large as that aspect allows.
 */
export function planNmWholeBodyLayout(
  container: { width: number; height: number },
  image: { columns: number; rows: number }
): [NmViewportBox, NmViewportBox] | undefined {
  const { width: containerWidth, height: containerHeight } = container;
  const { columns, rows } = image;
  if (!(containerWidth > 0) || !(containerHeight > 0) || !(columns > 0) || !(rows > 0)) {
    return undefined;
  }

  const imageAspect = columns / rows;
  const viewportHeight = Math.min(containerHeight, containerWidth / (2 * imageAspect));
  const viewportWidth = viewportHeight * imageAspect;
  const width = viewportWidth / containerWidth;
  const height = viewportHeight / containerHeight;
  const x = (1 - 2 * width) / 2;
  const y = (1 - height) / 2;

  return [
    { x, y, width, height },
    { x: x + width, y, width, height },
  ];
}

export type NmWholeBodyViewport = NmViewportBox & {
  viewportId: string;
  displaySetInstanceUID?: string;
};

export type NmWholeBodyDisplaySet = {
  displaySetInstanceUID: string;
  nmWholeBodySide?: string;
  nmColumns?: number;
  nmRows?: number;
};

const LAYOUT_EPSILON = 0.004;

function sameBox(current: NmViewportBox, next: NmViewportBox): boolean {
  return (
    Math.abs(current.x - next.x) <= LAYOUT_EPSILON &&
    Math.abs(current.y - next.y) <= LAYOUT_EPSILON &&
    Math.abs(current.width - next.width) <= LAYOUT_EPSILON &&
    Math.abs(current.height - next.height) <= LAYOUT_EPSILON
  );
}

/**
 * Returns replacement geometry when the two on-screen framesets are the
 * anterior/posterior pair and their boxes do not yet match the image aspect.
 */
export function nextNmWholeBodyBoxes(
  viewports: NmWholeBodyViewport[],
  displaySets: NmWholeBodyDisplaySet[],
  container: { width: number; height: number } | undefined
): NmWholeBodyViewport[] | undefined {
  if (!container || viewports.length !== 2) {
    return undefined;
  }

  const byId = new Map(
    displaySets.map(displaySet => [displaySet.displaySetInstanceUID, displaySet])
  );
  const placed = viewports.map(viewport => ({
    viewport,
    displaySet: viewport.displaySetInstanceUID
      ? byId.get(viewport.displaySetInstanceUID)
      : undefined,
  }));
  const anterior = placed.find(item => item.displaySet?.nmWholeBodySide === 'anterior');
  const posterior = placed.find(item => item.displaySet?.nmWholeBodySide === 'posterior');
  const columns = anterior?.displaySet?.nmColumns;
  const rows = anterior?.displaySet?.nmRows;
  if (!anterior || !posterior || !columns || !rows) {
    return undefined;
  }

  const boxes = planNmWholeBodyLayout(container, { columns, rows });
  if (!boxes) {
    return undefined;
  }

  const assigned = [
    { viewport: anterior.viewport, box: boxes[0] },
    { viewport: posterior.viewport, box: boxes[1] },
  ];
  if (assigned.every(item => sameBox(item.viewport, item.box))) {
    return undefined;
  }

  return assigned.map(item => ({ ...item.viewport, ...item.box }));
}
