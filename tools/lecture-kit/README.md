# Lecture kit

Figures, live widgets and the in-page editor that the EE124 lecture pages
(Drive › Lectures) carry inside them. `inject.py` adds the kit to a page,
marks the editable parts (`<!--E:title-->`, `<!--E:goals-->`,
`<!--E:theory-->`) and places widgets (`<div class="eew" data-w="name">`).
The spec files with the anchors (lecture text) are not kept here because the
repo is public.

- `core.js` — complex numbers, SVG builders, phasor diagram, sliders, boot.
- `w_poly.js` — Unit V (rotating phasors, Y/Δ, 4-wire, two-wattmeter, Millman).
- `w_circ.js` — Units IV, VI, VII (coupled coils, transformer, per unit,
  symmetrical components, two-ports).
- `w_ac.js` — Units II, III (power wave, triangles, pf correction, max power,
  resonance, RC filters) and `EE.plot`.
- `edit.js` — answers the portal's `postMessage({eeEdit})` (start, exec, math,
  widget, save) so the admin can edit the marked parts in place.
