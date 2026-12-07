import { defaultNmColormaps, NM_COLORMAPS_CUSTOMIZATION } from './nmColormaps';

export default function getCustomizationModule() {
  return [
    {
      name: 'default',
      value: {
        [NM_COLORMAPS_CUSTOMIZATION]: defaultNmColormaps,
      },
    },
  ];
}
