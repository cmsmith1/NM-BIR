import { NM_FIT_MAX_FRAMESETS, planNmFitGrid } from './nmFitDisplay';

/**
 * Stack layout for NM framesets. The NM mode activates this protocol by id `nm`.
 * The module name passed to addProtocol must be the same id.
 *
 * The first enabled stage wins. A whole-body anterior/posterior pair opens
 * in two tall viewports. Otherwise STATIC framesets use Fit Display for three
 * to twelve viewports. Two framesets open side by side, and one frameset stays
 * 1-up. Cine index sync is applied after the viewports exist, and only when
 * the frame counts match.
 */
function wholeBodySelector(side: 'anterior' | 'posterior') {
  return {
    seriesMatchingRules: [
      {
        weight: 10,
        attribute: 'Modality',
        constraint: {
          equals: 'NM',
        },
        required: true,
      },
      {
        weight: 10,
        attribute: 'nmImageType',
        constraint: {
          equals: 'WHOLE BODY',
        },
        required: true,
      },
      {
        weight: 10,
        attribute: 'nmWholeBodySide',
        constraint: {
          equals: side,
        },
        required: true,
      },
    ],
  };
}

function stackViewport() {
  return {
    viewportType: 'stack',
    toolGroupId: 'default',
    allowUnmatchedView: true,
  };
}

function nmViewport(displaySetId: string, matchedDisplaySetsIndex = 0) {
  return {
    viewportOptions: stackViewport(),
    displaySets: [
      {
        id: displaySetId,
        ...(matchedDisplaySetsIndex ? { matchedDisplaySetsIndex } : {}),
      },
    ],
  };
}

function fitStage(count: number) {
  const { rows, columns, layoutOptions } = planNmFitGrid(count);
  return {
    id: `nm-fit-${count}`,
    name: `NM fit ${count}`,
    stageActivation: {
      enabled: {
        minViewportsMatched: count,
      },
    },
    viewportStructure: {
      layoutType: 'grid',
      properties: {
        rows,
        columns,
        ...(layoutOptions ? { layoutOptions } : {}),
      },
    },
    viewports: Array.from({ length: count }, (_, index) => nmViewport('nmStatic', index)),
  };
}

const fitStages = Array.from({ length: NM_FIT_MAX_FRAMESETS - 2 }, (_, index) =>
  fitStage(NM_FIT_MAX_FRAMESETS - index)
);

const nmProtocol = {
  id: 'nm',
  name: 'Nuclear Medicine',
  description: 'Stack viewports for NM framesets, including STATIC Fit Display',
  protocolMatchingRules: [],
  toolGroupIds: ['default'],
  numberOfPriorsReferenced: 0,
  displaySetSelectors: {
    nmDisplaySetId: {
      seriesMatchingRules: [
        {
          weight: 10,
          attribute: 'Modality',
          constraint: {
            equals: 'NM',
          },
          required: true,
        },
        {
          weight: 1,
          attribute: 'numImageFrames',
          constraint: {
            greaterThan: 0,
          },
        },
      ],
    },
    nmStatic: {
      seriesMatchingRules: [
        {
          weight: 10,
          attribute: 'Modality',
          constraint: {
            equals: 'NM',
          },
          required: true,
        },
        {
          weight: 10,
          attribute: 'nmImageType',
          constraint: {
            equals: 'STATIC',
          },
          required: true,
        },
        {
          weight: 1,
          attribute: 'numImageFrames',
          constraint: {
            greaterThan: 0,
          },
        },
      ],
    },
    nmAnterior: wholeBodySelector('anterior'),
    nmPosterior: wholeBodySelector('posterior'),
  },
  defaultViewport: {
    viewportOptions: stackViewport(),
    displaySets: [
      {
        id: 'nmDisplaySetId',
        matchedDisplaySetsIndex: -1,
      },
    ],
  },
  stages: [
    {
      id: 'nm-whole-body',
      name: 'NM whole body',
      stageActivation: {
        enabled: {
          displaySetSelectorsMatched: ['nmAnterior', 'nmPosterior'],
        },
      },
      viewportStructure: {
        layoutType: 'grid',
        properties: {
          rows: 1,
          columns: 2,
          // Distinct position ids. x*columns would otherwise round both
          // narrow columns onto the same grid cell.
          layoutOptions: [
            { x: 0.34, y: 0, width: 0.16, height: 1, positionId: 'nm-anterior' },
            { x: 0.5, y: 0, width: 0.16, height: 1, positionId: 'nm-posterior' },
          ],
        },
      },
      viewports: [nmViewport('nmAnterior'), nmViewport('nmPosterior')],
    },
    ...fitStages,
    {
      id: 'nm-1x2',
      name: 'NM two framesets',
      stageActivation: {
        enabled: {
          minViewportsMatched: 2,
        },
      },
      viewportStructure: {
        layoutType: 'grid',
        properties: {
          rows: 1,
          columns: 2,
        },
      },
      viewports: [nmViewport('nmDisplaySetId'), nmViewport('nmDisplaySetId', 1)],
    },
    {
      id: 'nm-1x1',
      name: 'NM 1x1',
      stageActivation: {
        enabled: {
          minViewportsMatched: 0,
        },
      },
      viewportStructure: {
        layoutType: 'grid',
        properties: {
          rows: 1,
          columns: 1,
        },
      },
      viewports: [nmViewport('nmDisplaySetId')],
    },
  ],
};

export default function getHangingProtocolModule() {
  return [
    {
      name: nmProtocol.id,
      protocol: nmProtocol,
    },
  ];
}
