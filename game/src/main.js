// SUNSET COAST RUSH — boot and frame loop.
// Screens: title (with a demo race running behind the menu) -> countdown
// lights -> race -> finish card. Fixed 1/60 simulation steps with an
// accumulator, so the race plays identically at any display refresh rate.
// ?shot=start|grid|play|finish stages a deterministic frame for screenshots.

import { WIDTH, HEIGHT, STEP, RACE, TRACKS, PLAYER_CARS } from './config.js';
import { createRandom } from './random.js';
import { buildTrack } from './track.js';
import { createPlayer, playerTopSpeed, updatePlayer, EVENT_FINISH, EVENT_TIMEOUT, EVENT_COLLISION } from './physics.js';
import { createField, placeFieldOnGrid, racePosition, updateField } from './rivals.js';
import { render } from './render3d.js';
import { drawHUD, drawTitle, drawFinish, drawPause } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles, updateParticles, drawParticles, spawnDust, spawnSparks } from './particles.js';
import { autopilotInput, buildShotState } from './shots.js';

const BEST_KEY = 'sunset-coast-rush-best-v1';

function loadBestTimes() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function saveBestTimes(times) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(times));
  } catch {
    // Private mode etc: best times just don't persist.
  }
}

function makeRace(seed, trackIndex, carIndex) {
  const track = buildTrack(TRACKS[trackIndex], createRandom(seed));
  const player = createPlayer(PLAYER_CARS[carIndex]);
  const field = createField(track, createRandom(seed + 7), playerTopSpeed(player));
  placeFieldOnGrid(field, track.trackLength);
  return { track, player, field };
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 1) || 1;
  const shotKind = params.get('shot');
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const input = createInput();
  const audio = createAudio();
  const setStatus = (text) => {
    if (statusEl) statusEl.textContent = text;
  };

  if (shotKind) {
    const state = buildShotState(shotKind, seed);
    state.bestTimes = loadBestTimes();
    setStatus(`Sunset Coast Rush — ${shotKind} shot`);
    let frames = 0;
    const drawShot = () => {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      render(ctx, state);
      if (state.phase === 'race') drawHUD(ctx, state);
      else if (state.phase === 'title') drawTitle(ctx, state);
      else if (state.phase === 'finish') drawFinish(ctx, state);
      else if (state.phase === 'countdown') {
        drawHUD(ctx, state);
      }
      updateParticles(state.particles, STEP);
      drawParticles(ctx, state.particles);
      frames += 1;
      if (frames >= 3) {
        window.__shotReady = true;
        return;
      }
      requestAnimationFrame(drawShot);
    };
    requestAnimationFrame(drawShot);
    return;
  }

  const state = {
    phase: 'title',
    seed,
    selectedTrack: 0,
    selectedCar: 0,
    tracks: TRACKS,
    cars: PLAYER_CARS,
    bestTimes: loadBestTimes(),
    isNewBest: false,
    countdownStep: 3,
    countdownT: 0,
    steer: 0,
    braking: false,
    raceTime: 0,
    track: null,
    player: null,
    field: null,
    particles: createParticles(),
    demoPilot: { lane: 1 },
    pausedFrom: null,
  };

  function startDemo() {
    const race = makeRace(state.seed, state.selectedTrack, state.selectedCar);
    state.track = race.track;
    state.player = race.player;
    state.field = race.field;
    state.demoPilot = { lane: 1 };
    state.raceTime = 0;
  }

  function startRace() {
    const race = makeRace(state.seed, state.selectedTrack, state.selectedCar);
    state.track = race.track;
    state.player = race.player;
    state.field = race.field;
    state.particles = createParticles();
    state.phase = 'countdown';
    state.countdownStep = 3;
    state.countdownT = 0;
    state.raceTime = 0;
    state.isNewBest = false;
    audio.unlock();
    audio.countBeep(false);
    setStatus('Countdown 3');
    input.clearPressed();
  }

  function finishRace() {
    const { player, field, track } = state;
    const position = racePosition(field, player, track.trackLength);
    player.finishPosition = position;
    player.won = position === 1;
    if (player.won) player.score += RACE.scoreWin;
    const trackId = track.def.id;
    const prevBest = state.bestTimes[trackId];
    if (player.finishTime !== null && (prevBest === undefined || player.finishTime < prevBest)) {
      state.bestTimes[trackId] = player.finishTime;
      state.isNewBest = true;
      saveBestTimes(state.bestTimes);
    }
    state.phase = 'finish';
    audio.engineOff();
    audio.fanfare(player.won);
    setStatus(`Finished P${position}`);
    input.clearPressed();
  }

  startDemo();
  setStatus('Title');

  function stepRace(dt) {
    const { player, field, track } = state;
    const adapter = input.adapter();
    const events = updatePlayer(player, dt, adapter, track, [...field.rivals, ...field.cruisers]);
    updateField(field, dt, player, track, playerTopSpeed(player));
    state.steer = adapter.steer();
    state.braking = adapter.brake();
    state.raceTime = player.raceTime;
    if (events & EVENT_COLLISION) {
      spawnSparks(state.particles, WIDTH / 2, HEIGHT - 120);
      audio.hit();
    }
    if (events & EVENT_TIMEOUT) {
      setStatus(player.finished ? `Finished P${player.finishPosition || 8}` : 'Credit used');
    }
    if (player.offRoad && player.speed > 200) {
      spawnDust(state.particles, WIDTH / 2 - 90, HEIGHT - 60, 'rgba(185,138,78,0.7)');
      spawnDust(state.particles, WIDTH / 2 + 90, HEIGHT - 60, 'rgba(185,138,78,0.7)');
    }
    audio.engine(player.speed / (player.car.topSpeed * 2100), player.boost);
    if (events & EVENT_FINISH) finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    tick(now);
  }

  // Wall-clock accumulator: the sim always advances in fixed 1/60 steps, so
  // the countdown and the race run at real speed whatever the frame rate is.
  let lastNow = null;
  let acc = 0;
  function tick(now) {
    if (lastNow === null) lastNow = now;
    acc += Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      stepOnce();
      acc -= STEP;
      steps += 1;
    }
    if (steps === 5) acc = 0;

    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    render(ctx, state);
    updateParticles(state.particles, STEP);
    drawParticles(ctx, state.particles);
    if (state.phase === 'title') drawTitle(ctx, state);
    else if (state.phase === 'race' || state.phase === 'countdown' || state.phase === 'paused') drawHUD(ctx, state);
    else if (state.phase === 'finish') drawFinish(ctx, state);
    if (state.phase === 'paused') drawPause(ctx);
  }

  function stepOnce() {
    const dt = STEP;
    if (state.phase === 'title') {
      if (input.wasPressed('enter')) {
        startRace();
      } else {
        if (input.wasPressed('left')) {
          state.selectedCar = (state.selectedCar + PLAYER_CARS.length - 1) % PLAYER_CARS.length;
          startDemo();
        }
        if (input.wasPressed('right')) {
          state.selectedCar = (state.selectedCar + 1) % PLAYER_CARS.length;
          startDemo();
        }
        if (input.wasPressed('up')) {
          state.selectedTrack = (state.selectedTrack + TRACKS.length - 1) % TRACKS.length;
          startDemo();
        }
        if (input.wasPressed('down')) {
          state.selectedTrack = (state.selectedTrack + 1) % TRACKS.length;
          startDemo();
        }
        const others = [...state.field.rivals, ...state.field.cruisers];
        const demoInput = autopilotInput(state.player, state.track, state.field, state.demoPilot);
        const events = updatePlayer(state.player, dt, demoInput, state.track, others);
        updateField(state.field, dt, state.player, state.track, playerTopSpeed(state.player));
        if (events & EVENT_TIMEOUT) state.player.lapTimeLeft = RACE.lapTimeLimit;
        if (events & EVENT_FINISH) startDemo();
        state.raceTime = state.player.raceTime;
      }
    } else if (state.phase === 'countdown') {
      state.countdownT += dt;
      const step = 3 - Math.floor(state.countdownT / 0.8);
      if (step !== state.countdownStep) {
        state.countdownStep = Math.max(0, step);
        if (state.countdownStep > 0) {
          audio.countBeep(false);
          setStatus(`Countdown ${state.countdownStep}`);
        } else {
          audio.countBeep(true);
          setStatus('Go!');
        }
      }
      if (state.countdownT >= 3.2) {
        state.phase = 'race';
        setStatus('Go!');
      }
    } else if (state.phase === 'race') {
      if (input.wasPressed('pause')) {
        state.pausedFrom = 'race';
        state.phase = 'paused';
        audio.engineOff();
        setStatus('Paused');
      } else if (input.wasPressed('restart')) {
        startRace();
      } else {
        stepRace(dt);
      }
    } else if (state.phase === 'paused') {
      if (input.wasPressed('pause') || input.wasPressed('enter')) {
        state.phase = state.pausedFrom || 'race';
        setStatus(state.phase === 'race' ? 'Go!' : state.phase);
      } else if (input.wasPressed('restart')) {
        startRace();
      }
    } else if (state.phase === 'finish') {
      if (input.wasPressed('enter')) startRace();
      else if (input.wasPressed('change')) {
        state.phase = 'title';
        startDemo();
        setStatus('Title');
      }
    }
    if (input.wasPressed('mute')) {
      const muted = audio.toggleMute();
      setStatus(muted ? 'Muted' : state.phase === 'race' ? 'Go!' : state.phase);
    }
  }

  requestAnimationFrame(frame);
  window.__game = state;
}

boot();
