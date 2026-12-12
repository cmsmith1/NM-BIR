# Nuclear Medicine mode

Route `nm`. Valid when the study modalities include NM. It is registered after the longitudinal mode, so a study opened from the worklist still starts in longitudinal. Choose Nuclear Medicine to split NM multi-frame objects.

The stack viewport lists the NM SOP class handler before the default stack handler. CT in the same study still uses the stack viewport. The Cine button is the cornerstone `toggleCine` command. Play one of the two viewports; the other follows when its frame count matches. Upper / Lower sets the active frameset. Check All framesets to copy that same lower and upper onto every NM frameset. A whole-body study with anterior and posterior view codes opens those two framesets in tall viewports. Three or more STATIC framesets open in a Fit Display grid of up to twelve. A single multi-frame frameset opens in a Grid Display of its frames; use Grid page previous/next when there are more frames than tiles. Color maps come from `nm.colormaps`.
