# REHEARSAL — /thumbnail (the ordered film)

The only product shot kept. Renders the /animation/1–7 screens untouched, in
order /1 → /6 → /2 → /3 → /4 → /5 → /7, looping. Cuts land inside the
button-press frame (see DUR + TICKS in `8/page.tsx`).

## Controls

- Space / K or the rail Pause/Resume button: freezes the cut clock, the
  inner rAF clocks (shared `__TARO_FILM_PAUSED` flag), WAAPI entrances and
  CSS keyframes. Timecode shows `elapsed / total · beat - paused`.
- 1–9 / 0: 10 WAAPI transition variants, replays current entrance.
- H: hide/show chrome. Click a beat to seek.
- /stage-show redirects here; /thumbnail is the film route; /animation/1–7 are the source screens.

## Not checked

- No typecheck or Next build was run here — verify in the browser at desktop
  width + 390px, reduced-motion (parks on payoff frames), and Space pause.
