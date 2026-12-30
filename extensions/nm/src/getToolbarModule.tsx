import { NmColormapMenu, NmWindowMenu, NmZoomMenu } from './components/NmMenus';

export default function getToolbarModule() {
  return [
    {
      name: 'nm.windowMenu',
      defaultComponent: NmWindowMenu,
    },
    {
      name: 'nm.colormapMenu',
      defaultComponent: NmColormapMenu,
    },
    {
      name: 'nm.zoomMenu',
      defaultComponent: NmZoomMenu,
    },
  ];
}
