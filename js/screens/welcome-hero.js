// The first thing anyone sees: two runners in step on the night promenade, passing the light between them.
// Until you tap it plays by itself. From your first tap on, the two figures wait for you.

import { Stage } from '../stage/stage.js';
import { guideGhost } from '../core/ghost.js';

const BEAT_S = 2.1;
const REP_S = 0.8;

export function heroStage(canvas, { bottom, name }) {
  let timer;
  let playing = true;
  const stage = new Stage(canvas, {
    ghosts: [{ ghost: guideGhost('knee', 60, BEAT_S), name }],
    signs: [], metresPerRep: 14, bottom,
    onGhostBeat(_, t) {
      stage.userRep({ t, sync: true });
      if (playing) timer = setTimeout(() => stage.tapRep('knee'), (BEAT_S - 0.95) * 1000);
      else stage.friends[0].player.wait();
    },
  });
  stage.tapRep('knee');
  stage.start();

  return {
    /** One rep, together. Returns false while the last one is still going. */
    rep(done) {
      if (this.busy) return false;
      clearTimeout(timer);
      playing = false;
      this.busy = true;
      stage.tapRep('knee');
      stage.friends[0].player.cue(REP_S);
      timer = setTimeout(() => { this.busy = false; done(); }, REP_S * 1000);
      return true;
    },
    destroy() { clearTimeout(timer); stage.destroy(); },
  };
}
