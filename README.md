# NM-BIR

**An open-source IHE Nuclear Medicine Basic Image Review (BIR) display for the [OHIF Viewer](https://github.com/OHIF/Viewers) (v3, Cornerstone3D).**

> Status: early development. Planning and spec review began December 2026. Expect breaking changes.

## Why

General-purpose web DICOM viewers handle CT and MR well, but nuclear medicine studies need a review display of their own: multi-frame NM objects with energy-window, detector, rotation, and gating frame vectors; NM color maps; and linked cine for cardiac and dynamic studies. The [IHE Radiology NM Image profile](https://www.ihe.net/resources/technical_frameworks/#radiology) defines what a basic NM review display should do. NM-BIR aims to add that display to OHIF as an extension and viewer mode, so anyone can open a standard NM study in a browser and review it the way the profile describes.

## Scope

- **NM extension for OHIF v3**: parses the NM multi-frame frame vectors and groups frames into the correct series and views.
- **Basic review mode**: IHE-style layouts, NM color maps and windowing defaults, and synchronized cine.
- **Cardiac display** (second milestone): standard short-axis, vertical long-axis, and horizontal long-axis review with stress and rest side by side.
- **Conformance notes**: a checklist that maps each IHE BIR display requirement to the code that implements it.

## Data

Only **public, de-identified DICOM sample data** is used for development, tests, and screenshots. Never commit patient data or proprietary data.

## Built with

Built in the open with [Grok Build](https://grok.com/build) as the coding agent, plan first, with one short-lived branch per change.

## Roadmap

See [ROADMAP.md](ROADMAP.md).

## Contributing

Issues and pull requests are welcome. Please open an issue first for larger changes.

## License

[MIT](LICENSE)
