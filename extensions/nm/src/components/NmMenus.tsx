import React, { useState } from 'react';
import { useSystem } from '@ohif/core';
import {
  Button,
  Icons,
  Popover,
  PopoverContent,
  PopoverTrigger,
  useIconPresentation,
} from '@ohif/ui-next';
import { NM_COLORMAPS_CUSTOMIZATION, nmColormapList } from '../nmColormaps';

type NmMenuProps = {
  location?: string | number;
  isOpen?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  disabled?: boolean;
};

function useMenuPlacement(location: NmMenuProps['location']) {
  const { servicesManager } = useSystem();
  const { toolbarService } = servicesManager.services;
  return toolbarService.getAlignAndSide(location);
}

function MenuTrigger({
  disabled,
  iconName,
  dataCy,
  rest,
}: {
  disabled?: boolean;
  iconName: string;
  dataCy: string;
  rest: Record<string, unknown>;
}) {
  const { IconContainer, className: iconClassName, containerProps } = useIconPresentation();
  const icon = (
    <Icons.ByName
      name={iconName}
      className={iconClassName}
    />
  );

  if (IconContainer) {
    return (
      <IconContainer
        disabled={disabled}
        icon={iconName}
        data-cy={dataCy}
        {...rest}
        {...containerProps}
      >
        {icon}
      </IconContainer>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={disabled}
      dataCY={dataCy}
    >
      {icon}
    </Button>
  );
}

export function NmWindowMenu(props: NmMenuProps) {
  const { location, isOpen = false, onOpen, onClose, disabled, ...rest } = props;
  const { align, side } = useMenuPlacement(location);
  const { servicesManager, commandsManager } = useSystem();
  const { viewportGridService, cornerstoneViewportService } = servicesManager.services;
  const [lower, setLower] = useState('0');
  const [upper, setUpper] = useState('0');
  const [group, setGroup] = useState(false);

  const handleOpenChange = (open: boolean) => {
    if (open) {
      const viewportId = viewportGridService.getActiveViewportId();
      const viewport = viewportId
        ? cornerstoneViewportService?.getCornerstoneViewport(viewportId)
        : undefined;
      const range = viewport?.getProperties?.()?.voiRange;
      if (range && Number.isFinite(range.lower) && Number.isFinite(range.upper)) {
        setLower(String(range.lower));
        setUpper(String(range.upper));
      }
      onOpen?.();
      return;
    }
    onClose?.();
  };

  const apply = () => {
    commandsManager.run({
      commandName: 'setNmWindow',
      context: 'CORNERSTONE',
      commandOptions: { lower: Number(lower), upper: Number(upper), group },
    });
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={handleOpenChange}
    >
      <PopoverTrigger
        asChild
        className="flex items-center justify-center"
      >
        <div>
          <MenuTrigger
            disabled={disabled}
            iconName="tool-window-level"
            dataCy="nm-window"
            rest={rest}
          />
        </div>
      </PopoverTrigger>
      <PopoverContent
        className="border-none bg-transparent p-0 shadow-none"
        side={side}
        align={align}
        alignOffset={0}
        sideOffset={5}
      >
        <div className="bg-popover text-foreground w-64 space-y-3 rounded-lg p-4 text-sm shadow-md">
          <div className="font-medium">Upper / lower</div>
          <label className="flex items-center gap-2">
            <span className="w-14">Lower</span>
            <input
              data-cy="nm-window-lower"
              className="border-input bg-background w-full rounded border px-2 py-1"
              type="number"
              value={lower}
              onChange={event => setLower(event.target.value)}
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="w-14">Upper</span>
            <input
              data-cy="nm-window-upper"
              className="border-input bg-background w-full rounded border px-2 py-1"
              type="number"
              value={upper}
              onChange={event => setUpper(event.target.value)}
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              data-cy="nm-window-group"
              type="checkbox"
              checked={group}
              onChange={event => setGroup(event.target.checked)}
            />
            All framesets
          </label>
          <Button
            variant="default"
            dataCY="nm-window-apply"
            onClick={apply}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function NmColormapMenu(props: NmMenuProps) {
  const { location, isOpen = false, onOpen, onClose, disabled, ...rest } = props;
  const { align, side } = useMenuPlacement(location);
  const { servicesManager, commandsManager } = useSystem();
  const { customizationService } = servicesManager.services;
  const colormaps = nmColormapList(
    customizationService.getCustomization(NM_COLORMAPS_CUSTOMIZATION)
  );

  const handleOpenChange = (open: boolean) => {
    if (open) {
      onOpen?.();
      return;
    }
    onClose?.();
  };

  const choose = (colormapName: string) => {
    commandsManager.run({
      commandName: 'setNmColormap',
      context: 'CORNERSTONE',
      commandOptions: { colormapName },
    });
    onClose?.();
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={handleOpenChange}
    >
      <PopoverTrigger
        asChild
        className="flex items-center justify-center"
      >
        <div>
          <MenuTrigger
            disabled={disabled}
            iconName="icon-color-lut"
            dataCy="nm-colormap"
            rest={rest}
          />
        </div>
      </PopoverTrigger>
      <PopoverContent
        className="border-none bg-transparent p-0 shadow-none"
        side={side}
        align={align}
        alignOffset={0}
        sideOffset={5}
      >
        <div className="bg-popover w-48 space-y-1 rounded-lg p-2 shadow-md">
          {colormaps.map(colormap => (
            <Button
              key={colormap.name}
              variant="ghost"
              className="w-full justify-start"
              dataCY={`nm-colormap-${colormap.name}`}
              onClick={() => choose(colormap.name)}
            >
              {colormap.label}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
