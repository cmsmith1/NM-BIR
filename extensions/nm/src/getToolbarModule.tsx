import { NmColormapMenu, NmWindowMenu } from './components/NmMenus';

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
  ];
}
