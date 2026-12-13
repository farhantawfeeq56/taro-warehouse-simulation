'use client';

/**
 * /thumbnail — The ordered film, exactly as /animation/1–7 play.
 *
 * The original screens are rendered untouched (same components, same UI —
 * nothing restyled, no labels added). This page only choreographs them:
 *
 * /1 → (Generate press) → /6 → (arrows through all 4) → /2 → (Simulate
 * press) → /3 → (plays once) → /4 → (plays once) → /5 → (Generate press)
 * → /7 → loop.
 *
 * Fixed film cuts: /1→/6 dolly in, /6→/2 button tap, /2→/3 dolly in,
 * /3→/4 dolly in, /4→/5 dolly in, /5→/7 + loop dolly in.
 *
 * Transition design (wrapper-level keyframes, Web Animations API):
 * - Spatial model: the story moves forward, so most variants push left.
 *   The outgoing screen accelerates out (ease-in) while the incoming screen
 *   is staged off-canvas, holds, then decelerates in (ease-out-expo).
 * - Layered timing: opacity lands around 62% of the move while scale and
 *   blur keep settling to 100% — one gesture with a soft settle.
 * - The outgoing screen keeps its live DOM node through the whole exit.
 * - Build frames never flash: idle screens (/6, /3, /4) mount hidden ahead
 *   of time; auto-playing screens (/1 /2 /5 /7) mount fresh at reveal.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import A1 from '@/app/animation/1/page';
import A6 from '@/app/animation/6/page';
import A2 from '@/app/animation/2/page';
import A3 from '@/app/animation/3/page';
import A4 from '@/app/animation/4/page';
import A5 from '@/app/animation/5/page';
import A7 from '@/app/animation/7/page';

/* Reveal → cut, in seconds. Press-frame cuts use each screen's own constants:
   /1 CLICK_T=12.2, /2 CLICK_T=2.25, /5 CLICK_T=1.1, /3 TOTAL=3, /4 TOTAL=8.5.
   /3 cuts 0.3s after its run settles; /4 cuts 0.5s after typing ends;
   /6 cuts 0.8s after landing on warehouse 4. */
const DUR = [12.35, 2.6, 2.4, 3.5, 7.3, 1.25, 3.2];

/* Idle-until-triggered screens to keep mounted (hidden) while visible. /3 also
   pre-builds during /1 so its warehouses + simulations are ready at reveal.
   /5 is NOT warmed: it auto-runs on mount, so it mounts fresh at reveal. */
const WARM: Record<number, number[]> = { 0: [1, 3], 1: [3], 2: [3], 3: [4] };

const SCREENS = [A1, A6, A2, A3, A4, A5, A7];

const EXPO_OUT = 'cubic-bezier(.22,1,.36,1)';
const EASE_IN = 'cubic-bezier(.55,.06,.68,.19)';

interface Transition {
  name: string;
  enterKf: Keyframe[];
  enterDur: number;
  enterDelay: number;
  enterEase: string;
  exitKf: Keyframe[];
  exitDur: number;
  exitEase: string;
  hold: number;
}

const TRANSITIONS: Transition[] = [
  {
    name: 'Push left',
    enterKf: [
      { opacity: '0', transform: 'translateX(72px) scale(1.025)', filter: 'blur(6px)', offset: 0 },
      { opacity: '1', transform: 'translateX(0px) scale(1.008)', filter: 'blur(0px)', offset: 0.62 },
      { opacity: '1', transform: 'translateX(0px) scale(1)', filter: 'blur(0px)', offset: 1 },
    ],
    enterDur: 650, enterDelay: 90, enterEase: EXPO_OUT,
    exitKf: [
      { opacity: '1', transform: 'translateX(0px) scale(1)', filter: 'blur(0px)', offset: 0 },
      { opacity: '0', transform: 'translateX(-64px) scale(0.985)', filter: 'blur(3px)', offset: 1 },
    ],
    exitDur: 430, exitEase: EASE_IN, hold: 700,
  },
  {
    name: 'Push up',
    enterKf: [
      { opacity: '0', transform: 'translateY(64px) scale(1.02)', filter: 'blur(5px)', offset: 0 },
      { opacity: '1', transform: 'translateY(0px) scale(1.006)', filter: 'blur(0px)', offset: 0.62 },
      { opacity: '1', transform: 'translateY(0px) scale(1)', filter: 'blur(0px)', offset: 1 },
    ],
    enterDur: 650, enterDelay: 90, enterEase: EXPO_OUT,
    exitKf: [
      { opacity: '1', transform: 'translateY(0px) scale(1)', filter: 'blur(0px)', offset: 0 },
      { opacity: '0', transform: 'translateY(-56px) scale(0.985)', filter: 'blur(3px)', offset: 1 },
    ],
    exitDur: 430, exitEase: EASE_IN, hold: 700,
  },
  {
    name: 'Soft dissolve',
    enterKf: [
      { opacity: '0', transform: 'scale(1.03)', filter: 'blur(5px)', offset: 0 },
      { opacity: '1', transform: 'scale(1.006)', filter: 'blur(0px)', offset: 0.62 },
      { opacity: '1', transform: 'scale(1)', filter: 'blur(0px)', offset: 1 },
    ],
    enterDur: 600, enterDelay: 60, enterEase: EXPO_OUT,
    exitKf: [{ opacity: '1', offset: 0 }, { opacity: '0', offset: 1 }],
    exitDur: 400, exitEase: 'ease-out', hold: 650,
  },
  {
    name: 'Swift slide',
    enterKf: [
      { opacity: '0', transform: 'translateX(220px)', offset: 0 },
      { opacity: '1', transform: 'translateX(0px)', offset: 1 },
    ],
    enterDur: 480, enterDelay: 60, enterEase: EXPO_OUT,
    exitKf: [
      { opacity: '1', transform: 'translateX(0px)', offset: 0 },
      { opacity: '0', transform: 'translateX(-160px)', offset: 1 },
    ],
    exitDur: 380, exitEase: EASE_IN, hold: 620,
  },
  {
    name: 'Dolly in',
    enterKf: [
      { opacity: '0', transform: 'translateY(24px) scale(0.93)', offset: 0 },
      { opacity: '1', transform: 'translateY(0px) scale(1.004)', offset: 0.62 },
      { opacity: '1', transform: 'translateY(0px) scale(1)', offset: 1 },
    ],
    enterDur: 600, enterDelay: 80, enterEase: EXPO_OUT,
    exitKf: [
      { opacity: '1', transform: 'scale(1)', offset: 0 },
      { opacity: '0', transform: 'scale(1.07)', offset: 1 },
    ],
    exitDur: 400, exitEase: EASE_IN, hold: 660,
  },
  {
    name: 'Pull back',
    enterKf: [
      { opacity: '0', transform: 'scale(1.06)', filter: 'blur(4px)', offset: 0 },
      { opacity: '1', transform: 'scale(1.008)', filter: 'blur(0px)', offset: 0.62 },
      { opacity: '1', transform: 'scale(1)', filter: 'blur(0px)', offset: 1 },
    ],
    enterDur: 650, enterDelay: 90, enterEase: EXPO_OUT,
    exitKf: [
      { opacity: '1', transform: 'scale(1)', offset: 0 },
      { opacity: '0', transform: 'scale(0.92)', offset: 1 },
    ],
    exitDur: 450, exitEase: EASE_IN, hold: 700,
  },
  {
    name: 'Blur melt',
    enterKf: [
      { opacity: '0', transform: 'scale(1.01)', filter: 'blur(10px)', offset: 0 },
      { opacity: '1', transform: 'scale(1.002)', filter: 'blur(0px)', offset: 0.62 },
      { opacity: '1', transform: 'scale(1)', filter: 'blur(0px)', offset: 1 },
    ],
    enterDur: 600, enterDelay: 70, enterEase: EXPO_OUT,
    exitKf: [
      { opacity: '1', filter: 'blur(0px)', offset: 0 },
      { opacity: '0', filter: 'blur(8px)', offset: 1 },
    ],
    exitDur: 500, exitEase: 'ease-in', hold: 700,
  },
  {
    name: 'Dip to black',
    enterKf: [
      { opacity: '0', transform: 'scale(1.015)', offset: 0 },
      { opacity: '1', transform: 'scale(1)', offset: 1 },
    ],
    enterDur: 500, enterDelay: 200, enterEase: EXPO_OUT,
    exitKf: [{ opacity: '1', offset: 0 }, { opacity: '0', offset: 1 }],
    exitDur: 200, exitEase: EASE_IN, hold: 760,
  },
  {
    name: 'Cover push',
    enterKf: [
      { opacity: '1', transform: 'translateX(100%)', offset: 0 },
      { opacity: '1', transform: 'translateX(0%)', offset: 1 },
    ],
    enterDur: 620, enterDelay: 0, enterEase: EXPO_OUT,
    exitKf: [
      { opacity: '1', offset: 0 },
      { opacity: '1', offset: 0.65 },
      { opacity: '0', offset: 1 },
    ],
    exitDur: 650, exitEase: 'linear', hold: 700,
  },
  {
    name: 'Hard cut',
    enterKf: [{ opacity: '1', offset: 0 }],
    enterDur: 1, enterDelay: 0, enterEase: 'linear',
    exitKf: [{ opacity: '0', offset: 0 }],
    exitDur: 1, exitEase: 'linear', hold: 60,
  },
  {
    // Button tap — no page slide. Outgoing dips + dims like a pressed
    // button, incoming fades in place. For /6→/2: the story beat is just
    // pressing ahead, not closing a page.
    name: 'Button tap',
    enterKf: [
      { opacity: '0', transform: 'scale(0.99)', offset: 0 },
      { opacity: '1', transform: 'scale(1)', offset: 1 },
    ],
    enterDur: 420, enterDelay: 120, enterEase: EXPO_OUT,
    exitKf: [
      { opacity: '1', transform: 'scale(1)', filter: 'brightness(1)', offset: 0 },
      { opacity: '1', transform: 'scale(0.972)', filter: 'brightness(0.9)', offset: 0.4 },
      { opacity: '0', transform: 'scale(0.972)', filter: 'brightness(0.9)', offset: 1 },
    ],
    exitDur: 420, exitEase: EASE_IN, hold: 640,
  },
];

export default function StageShow8() {
  const [step, setStep] = useState(0);
  const [leaving, setLeaving] = useState<{ idx: number; key: string } | null>(null);
  const [leavingStep, setLeavingStep] = useState(0);
  const [reduced, setReduced] = useState(true);
  const nodes = useRef(new Map<string, HTMLElement>());
  const mountRef = useRef(0);
  const phase = step % 7;
  const cycle = Math.floor(step / 7);
  // Chosen film cuts (edge i = screen i → next, looping): /1→/6 dolly in,
  // /6→/2 button tap, /2→/3 + /3→/4 + /4→/5 + /5→/7 + loop dolly in.
  const t = TRANSITIONS[[4, 10, 4, 4, 4, 4, 4][(phase + 6) % 7]];

  /* Pause: freezes the outer cut clock, the inner rAF clocks (each
     /animation screen skips its tick while the shared flag is set),
     WAAPI entrances and CSS keyframes. Space / K. */
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  /* Entry gate: the film holds its opening frame (inner rAF clocks
     frozen, no cut timers) until the viewer presses R. Not a pause —
     no paused chrome, just the still first frame. */
  const [started, setStarted] = useState(false);
  const startedRef = useRef(false);
  const heldRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const filmRootRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const togglePaused = () => {
    if (!pausedRef.current) {
      heldRef.current = Math.min(
        heldRef.current + (performance.now() - mountRef.current) / 1000,
        DUR[phaseRef.current],
      );
    }
    const next = !pausedRef.current;
    pausedRef.current = next;
    (window as any).__TARO_FILM_PAUSED = next;
    try {
      const anims = filmRootRef.current?.getAnimations({ subtree: true }) ?? [];
      (anims as Animation[]).forEach((a) => {
        if (next) a.pause();
        else a.play();
      });
    } catch {
      /* getAnimations unavailable: outer + rAF clocks still freeze */
    }
    setPaused(next);
  };
  const toggleRef = useRef(togglePaused);
  toggleRef.current = togglePaused;

  const startFilm = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    pausedRef.current = false;
    (window as any).__TARO_FILM_PAUSED = false;
    try {
      const anims = filmRootRef.current?.getAnimations({ subtree: true }) ?? [];
      (anims as Animation[]).forEach((a) => a.play());
    } catch {
      /* outer + rAF clocks still start */
    }
    setPaused(false);
    setStarted(true);
  };
  const startRef = useRef(startFilm);
  startRef.current = startFilm;

  /* Retain the outgoing screen in the same commit as the cut, under its
     exact live key — otherwise its node unmounts before it can exit. */
  if (leavingStep !== step) {
    setLeavingStep(step);
    if (step > 0) {
      const prev = (step - 1) % 7;
      // Exact live key — otherwise the node remounts fresh and flashes.
      setLeaving({ idx: prev, key: `${Math.floor((step - 1) / 7)}-${prev}` });
    } else {
      setLeaving(null);
    }
  }

  useEffect(() => {
    setReduced(!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    (window as any).__TARO_FILM_PAUSED = true;
    return () => {
      (window as any).__TARO_FILM_PAUSED = false;
      pausedRef.current = false;
    };
  }, []);

  /* Release the outgoing node once its exit has played through. */
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), reduced ? 60 : t.hold);
    return () => window.clearTimeout(timer);
  }, [leaving, reduced, t]);

  /* Enter: staged off-canvas, holds, decelerates in with a settle. */
  useLayoutEffect(() => {
    if (reduced || !startedRef.current) return;
    nodes.current.get(`${cycle}-${phase}`)?.animate(t.enterKf, {
      duration: t.enterDur,
      delay: t.enterDelay,
      easing: t.enterEase,
      fill: 'both',
    });
  }, [step, phase, cycle, reduced, t, started]);

  /* Exit: accelerates out the moment the cut lands. */
  const leavingKey = leaving?.key;
  useLayoutEffect(() => {
    if (reduced || !leavingKey) return;
    const el = nodes.current.get(leavingKey);
    if (!el) {
      setLeaving(null);
      return;
    }
    el.animate(t.exitKf, {
      duration: t.exitDur,
      easing: t.exitEase,
      fill: 'both',
    });
  }, [leavingKey, reduced, t]);

  /* Keys: R enters, Space/K pause. The R listener is capture-phase so the
     film sees real presses before the pre-mounted hidden screens do: a
     real R would otherwise pre-play hidden /3 + /4 (they finish invisibly,
     then flash their final routes for a beat on reveal before their cue). */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k === 'r' || k === 'R') {
        // Synthetic cues for /3 + /4 are untrusted: let them through.
        if (!e.isTrusted) return;
        // Swallow real presses: hidden screens must not pre-play, and a
        // mid-film press must not desync the visible beat from the cut clock.
        e.stopPropagation();
        if (!startedRef.current) startRef.current();
        return;
      }
      if (k === ' ' || k === 'k' || k === 'K') {
        e.preventDefault();
        toggleRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  /* Reset the held clock whenever the film cuts to a new screen. */
  useEffect(() => {
    heldRef.current = 0;
  }, [step]);

  /* Drive each screen keys + advance. Pause-aware: while paused the
     clock freezes (timers cleared, elapsed held); on resume the
     remaining presses + cut are rescheduled from the held elapsed time. */
  useEffect(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
    if (pausedRef.current || !startedRef.current) return;
    mountRef.current = performance.now();
    const base = heldRef.current;
    const press = (key: string, at: number) => {
      const delay = at - base;
      if (delay <= 0) return;
      timersRef.current.push(
        window.setTimeout(
          () => window.dispatchEvent(new KeyboardEvent('keydown', { key })),
          delay * 1000,
        ),
      );
    };
    // /6 is arrow-driven: 1→2 as normal, then a rapid 2→3→4 to land on
    // the last warehouse, then cut.
    if (phase === 1) {
      press('ArrowRight', 1.2);
      press('ArrowRight', 1.5);
      press('ArrowRight', 1.8);
    }
    // /3 and /4 play once per R: their builds finished while hidden.
    if (phase === 3) press('r', 0.2);
    if (phase === 4) press('r', 0.2);
    const remain = Math.max(0, DUR[phase] - base);
    timersRef.current.push(window.setTimeout(() => setStep((s) => s + 1), remain * 1000));
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current = [];
    };
  }, [step, phase, paused, started]);

  const warm = WARM[phase] ?? [];

  return (
    <div ref={filmRootRef} data-film-paused={paused || !started || undefined} className="fixed inset-0 overflow-hidden bg-[#F3F4F1]">
      <style>{`[data-film-paused] *{animation-play-state:paused !important} .bg-background{background-color:#F3F4F1 !important} .bg-muted\\/20{background-color:#F3F4F1 !important}`}</style>
      {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
        const isVis = idx === phase;
        const isWarm = warm.includes(idx);
        const isLeaving = leaving?.idx === idx;
        if (!isVis && !isWarm && !isLeaving) return null;
        const C = SCREENS[idx];
        const renderKey = isLeaving && leaving ? leaving.key : `${cycle}-${idx}`;
        return (
          <div
            key={renderKey}
            ref={(el) => {
              if (el) nodes.current.set(renderKey, el);
              else nodes.current.delete(renderKey);
            }}
            aria-hidden={!isVis}
            className="absolute inset-0"
            style={{
              zIndex: isVis ? 20 : isLeaving ? 10 : 0,
              opacity: reduced && isVis ? 1 : 0,
              visibility: isVis || isLeaving ? 'visible' : 'hidden',
              pointerEvents: isVis ? 'auto' : 'none',
            }}
          >
            <C />
          </div>
        );
      })}
    </div>
  );
}
