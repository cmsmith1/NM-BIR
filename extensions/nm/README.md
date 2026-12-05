# Nuclear Medicine

In-tree extension for the IHE Radiology NM Image profile (Image Display, General NM).

Phase 1 splits one NM multi-frame object into framesets by energy window, detector, and phase, and adds grayscale, hot iron, invert, and a color bar. Open the Nuclear Medicine mode (`nm`). The default longitudinal mode still uses the ordinary stack handler.

`hot_iron` is Cornerstone's built-in colormap. It is not claimed to be an SNM standard palette.
