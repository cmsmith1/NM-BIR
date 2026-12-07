/**
 * Stack layout for NM framesets. The NM mode activates this protocol by id `nm`.
 * The module name passed to addProtocol must be the same id.
 *
 * The first enabled stage wins. Two or more framesets open side by side.
 * One frameset stays 1-up. Cine index sync is applied after the viewports
 * exist, and only when the frame counts match.
 */
function stackViewport() {
  return {
    viewportType: 'stack',
    toolGroupId: 'default',
    allowUnmatchedView: true,
  };
}

const nmProtocol = {
  id: 'nm',
  name: 'Nuclear Medicine',
  description: 'One or two stack viewports for NM framesets',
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
      viewports: [
        {
          viewportOptions: stackViewport(),
          displaySets: [{ id: 'nmDisplaySetId' }],
        },
        {
          viewportOptions: stackViewport(),
          displaySets: [{ id: 'nmDisplaySetId', matchedDisplaySetsIndex: 1 }],
        },
      ],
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
      viewports: [
        {
          viewportOptions: stackViewport(),
          displaySets: [{ id: 'nmDisplaySetId' }],
        },
      ],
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
