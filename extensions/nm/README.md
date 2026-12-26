# Nuclear Medicine

In-tree extension for the IHE Radiology NM Image profile (Image Display, General NM).

Phase 1 splits one NM multi-frame object into framesets by energy window, detector, and phase. Phase 2 plays those stacks with the existing cine control. Two framesets open side by side. Viewports with the same frame count keep the same frame index. Phase 3 sets upper and lower window levels on the active frameset, or on every NM frameset when All framesets is checked. Phase 4 shows a whole-body anterior and posterior pair in two viewports sized to the image aspect. A detector with no view code is not part of that pair. Phase 5 opens three to twelve STATIC framesets in a Fit Display grid. Phase 6 tiles the frames of a single multi-frame frameset in a Grid Display (up to thirty-two tiles, eight columns) with previous/next page controls. A reconstructed tomo frameset opens in axial, sagittal, and coronal planes. Slice position follows the Slice Vector, and a reconstructed gated tomo stays a stack. The color map menu reads customization `nm.colormaps`. Invert runs only while the viewport colormap is grayscale. Open the Nuclear Medicine mode (`nm`). The default longitudinal mode still uses the ordinary stack handler.

`hot_iron` is Cornerstone's built-in colormap. It is not claimed to be an SNM standard palette.
