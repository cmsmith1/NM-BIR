import React, { useState } from 'react';
import { useSystem } from '@ohif/core';
import {
  Button,
  Icons,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Slider,
  useIconPresentation,
} from '@ohif/ui-next';
import { NM_COLORMAPS_CUSTOMIZATION, nmColormapList } from '../nmColormaps';
import {
  nmWindowSliderBounds,
  nmWindowSliderStep,
  type NmScalarRange,
} from '../nmWindow';
import { NM_ZOOM_PRESETS, nmZoomLabel } from '../nmZoom';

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

function rangeOf(range: unknown): NmScalarRange | undefined {
  if (
    Array.isArray(range) &&
    Number.isFinite(range[0]) &&
    Number.isFinite(range[1]) &&
    range[1] >= range[0]
  ) {
    return { min: range[0], max: range[1] };
  }
  return undefined;
}

function scalarRangeOf(viewport): NmScalarRange | undefined {
  const imageData = viewport?.getImageData?.();
  const voxelManager =
    imageData?.voxelManager ??
    imageData?.get?.('voxelManager')?.voxelManager ??
    viewport?.getVoxelManager?.();
  return (
    rangeOf(voxelManager?.getRange?.()) ??
    rangeOf(imageData?.getRange?.()) ??
    rangeOf(imageData?.imageData?.getRange?.())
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
  const [scalarRange, setScalarRange] = useState<NmScalarRange | undefined>();

  const applyWindow = (nextLower: number, nextUpper: number, nextGroup = group) => {
    commandsManager.run({
      commandName: 'setNmWindow',
      context: 'CORNERSTONE',
      commandOptions: { lower: nextLower, upper: nextUpper, group: nextGroup },
    });
  };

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
      setScalarRange(scalarRangeOf(viewport));
      onOpen?.();
      return;
    }
    onClose?.();
  };

  const apply = () => {
    applyWindow(Number(lower), Number(upper));
  };

  const lowerValue = Number(lower);
  const upperValue = Number(upper);
  const bounds = nmWindowSliderBounds(scalarRange, {
    lower: Number.isFinite(lowerValue) ? lowerValue : 0,
    upper: Number.isFinite(upperValue) ? upperValue : 1,
  });
  const step = nmWindowSliderStep(bounds);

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
        <div className="bg-popover text-foreground w-72 space-y-3 rounded-lg p-4 text-sm shadow-md">
          <div className="font-medium">Upper / lower</div>
          <label className="block space-y-2">
            <span className="flex items-center gap-2">
              <span className="w-14">Lower</span>
              <input
                data-cy="nm-window-lower"
                className="border-input bg-background w-full rounded border px-2 py-1"
                type="number"
                value={lower}
                onChange={event => setLower(event.target.value)}
              />
            </span>
            <Slider
              data-cy="nm-window-lower-slider"
              min={bounds.min}
              max={Number.isFinite(upperValue) ? upperValue : bounds.max}
              step={step}
              value={[Number.isFinite(lowerValue) ? lowerValue : bounds.min]}
              onValueChange={([nextLower]) => {
                const clamped = Math.min(
                  nextLower,
                  Number.isFinite(upperValue) ? upperValue : nextLower
                );
                setLower(String(clamped));
                applyWindow(clamped, Number.isFinite(upperValue) ? upperValue : clamped);
              }}
            />
          </label>
          <label className="block space-y-2">
            <span className="flex items-center gap-2">
              <span className="w-14">Upper</span>
              <input
                data-cy="nm-window-upper"
                className="border-input bg-background w-full rounded border px-2 py-1"
                type="number"
                value={upper}
                onChange={event => setUpper(event.target.value)}
              />
            </span>
            <Slider
              data-cy="nm-window-upper-slider"
              min={Number.isFinite(lowerValue) ? lowerValue : bounds.min}
              max={bounds.max}
              step={step}
              value={[Number.isFinite(upperValue) ? upperValue : bounds.max]}
              onValueChange={([nextUpper]) => {
                const clamped = Math.max(
                  nextUpper,
                  Number.isFinite(lowerValue) ? lowerValue : nextUpper
                );
                setUpper(String(clamped));
                applyWindow(Number.isFinite(lowerValue) ? lowerValue : clamped, clamped);
              }}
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

export function NmZoomMenu(props: NmMenuProps) {
  const { location, isOpen = false, onOpen, onClose, disabled } = props;
  const { align, side } = useMenuPlacement(location);
  const { commandsManager } = useSystem();
  const [zoom, setZoom] = useState(1);

  const handleOpenChange = (open: boolean) => {
    if (open) {
      onOpen?.();
      return;
    }
    onClose?.();
  };

  const choose = (nextZoom: number) => {
    commandsManager.run({
      commandName: 'setNmZoom',
      context: 'CORNERSTONE',
      commandOptions: { zoom: nextZoom },
    });
    setZoom(nextZoom);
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
        <Button
          variant="ghost"
          disabled={disabled}
          dataCY="nm-zoom"
          title="Zoom every NM frameset"
          className="h-8 min-w-8 px-2 text-sm"
        >
          {nmZoomLabel(zoom)}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="border-none bg-transparent p-0 shadow-none"
        side={side}
        align={align}
        alignOffset={0}
        sideOffset={5}
      >
        <div className="bg-popover w-36 space-y-1 rounded-lg p-2 shadow-md">
          {NM_ZOOM_PRESETS.map(zoom => (
            <Button
              key={zoom}
              variant="ghost"
              className="w-full justify-start"
              dataCY={`nm-zoom-${zoom}`}
              onClick={() => choose(zoom)}
            >
              {nmZoomLabel(zoom)}
            </Button>
          ))}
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
