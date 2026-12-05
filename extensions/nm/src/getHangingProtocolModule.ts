/**
 * One stack viewport. The NM mode activates this protocol by id `nm`.
 * The module name passed to addProtocol must be the same id.
 */
const nmProtocol = {
  id: 'nm',
  name: 'Nuclear Medicine',
  description: 'One stack viewport for an NM frameset',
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
    viewportOptions: {
      viewportType: 'stack',
      toolGroupId: 'default',
      allowUnmatchedView: true,
    },
    displaySets: [
      {
        id: 'nmDisplaySetId',
        matchedDisplaySetsIndex: -1,
      },
    ],
  },
  stages: [
    {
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
          viewportOptions: {
            viewportType: 'stack',
            toolGroupId: 'default',
            allowUnmatchedView: true,
          },
          displaySets: [
            {
              id: 'nmDisplaySetId',
            },
          ],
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
