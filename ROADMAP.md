# Roadmap

## Milestone 1: Basic NM review (in progress)
- [ ] Spike: load public NM sample studies into OHIF v3 and record what renders correctly today and what doesn't.
- [ ] NM frame-vector parser (energy window, detector, rotation, R-R interval, time slot, slice).
- [ ] NM display defaults: color maps, windowing, and orientation.
- [ ] Basic review mode with IHE BIR layouts and synchronized cine.
- [ ] Conformance checklist against the IHE BIR display requirements.

## Milestone 2: Cardiac review
- [ ] Short-axis, vertical long-axis, and horizontal long-axis layouts.
- [ ] Stress and rest side by side with linked navigation.
- [ ] Gated cine.

## Milestone 3: Radiation dose report reader
- [ ] Read IHE REM-NM radiopharmaceutical radiation dose structured reports (DICOM RRDSR) and show the administered activity and dose details in a panel next to the study, using public sample reports only.

## Later
- [ ] Packaging as an installable OHIF extension and mode.
- [ ] Demo deployment on public sample data.
