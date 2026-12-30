import { html, distance, plural, icons, inside } from '../html.js';
import { EXERCISES } from '../core/lessons.js';
import { describe, bestSet, beside, answer, walkFor } from '../core/gym.js';
import { crewStreak } from '../core/crew.js';
import { crossed } from '../core/route.js';
import { unpackGhost, guideGhost } from '../core/ghost.js';
import { passBaton, shareImage } from '../share.js';
import { drawGymCard, cardBlob } from '../card.js';
import { setsText } from './gym-session.js';
import { board } from './gym-board.js';

const lower = (id) => EXERCISES[id].name.toLowerCase();

/** One honest sentence about the two of you. Fewer reps is stated, never scolded. */
function verdict({ name, id, theirs, mine }) {
  const { extra, level } = beside(theirs, mine);
  const who = inside(name);
  if (answer({ set: bestSet(theirs) }, mine) === 'beat' && bestSet(theirs)[0] > 0) return `You beat ${who}'s ${lower(id)}.`;
  if (level && extra) return extra === 1 ? `You found the rep ${who} missed.` : `${extra} more than ${who}, at your own weight.`;
  return level ? `Level with ${who}.` : `You trained beside ${who}.`;
}

/** The workout is saved. See what went well, choose a lift to challenge friends with, and pass it on. */
export function gymDone(app, result) {
  const { workout, best, versus, volume, reps, before, after } = result;
  const { store } = app;
  const walk = walkFor(store.data.me.aim);
  const place = crossed(before, after); // a small note here: nobody ran anywhere
  const favourite = Math.max(0, workout.lifts.findIndex((l) => l.id === best[0]?.id));
  const dare = result.dare ?? favourite;
  const dareText = (i) => (workout.lifts[i] ? `${EXERCISES[workout.lifts[i].id].name}, ${describe(workout.lifts[i].id, bestSet(workout.lifts[i].sets))}. Beat it, or match the reps at your own weight.` : 'None this time.');
  const sets = workout.lifts.reduce((sum, l) => sum + l.sets.length, 0);

  return {
    html: html`
      <section class="page">
        <div class="row" style="align-items:start"><h1>${workout.name}, done.</h1>
          <button class="round glass" data-do="card" aria-label="Save a picture of this">${icons.picture}</button></div>
        ${versus && html`<div class="card stack" style="gap:14px"><div><h2>${verdict(versus)}</h2><p class="muted small">${EXERCISES[versus.id].name}: ${versus.name} in white, you in lime.</p></div>
          ${board({ id: versus.id, mine: versus.mine, rival: { name: versus.name, sets: versus.theirs } })}</div>`}
        ${best.length > 0 && html`<div class="card stack" style="gap:12px"><h2>${best.length === 1 ? 'A new best' : `${best.length} new bests`}</h2>
          ${best.slice(0, 3).map((r) => html`<div class="row"><span>${EXERCISES[r.id].name}</span><span class="end"><strong>${describe(r.id, r.now)}</strong><small class="muted">was ${describe(r.id, r.old)}</small></span></div>`)}${best.length > 3 && html`<p class="muted small">And ${best.length - 3} more.</p>`}</div>`}
        <div class="card stats">
          <div><b>${workout.minutes} min</b><span>training</span></div>
          <div><b>${volume ? `${volume.toLocaleString('en-IN')} kg` : reps}</b><span>${volume ? 'lifted' : 'reps'}</span></div>
          <div><b>${sets}</b><span>${sets === 1 ? 'set' : 'sets'}</span></div>
        </div>
        <details class="card"><summary><div><h2>Your challenge to them</h2><p class="muted small" id="dared">${dareText(dare)}</p></div></summary>
          <div class="choices" style="margin-top:14px">${workout.lifts.map((l, i) => html`<button class="choice" data-do="dare" data-value="${i}" aria-pressed="${i === dare}">${EXERCISES[l.id].name}<small>${setsText(l.id, l.sets)}</small></button>`)}</div></details>
        ${walk > 0 && html`<p><strong>Still have ${walk} minutes?</strong> An easy walk finishes the job. Tap Record on Today to count it.</p>`}
        <p class="muted small">This also moved your crew ${distance(after - before)} along its shared route${place ? `, to ${place.name}` : ''}.</p>
        <div class="actions push foot"><button class="btn main" data-do="pass">${versus ? 'Pass it back' : 'Pass the baton'}</button><button class="link" data-do="home">Not now</button></div>
      </section>`,
    actions: {
      dare(el) {
        const off = el.getAttribute('aria-pressed') === 'true'; // tap again to send no challenge
        result.dare = off ? -1 : Number(el.dataset.value);
        el.parentElement.querySelectorAll('.choice').forEach((b) => b.setAttribute('aria-pressed', String(!off && b === el)));
        document.getElementById('dared').textContent = dareText(result.dare);
      },
      async pass() {
        const chosen = result.dare ?? dare;
        store.setDare(chosen);
        const lift = workout.lifts[chosen];
        const counts = (list) => list.map((s) => s[1]).join('-');
        const text = versus ? `On ${lower(versus.id)} ${versus.name === 'Your friend' ? 'you' : versus.name} got ${counts(versus.theirs)}. I got ${counts(versus.mine)}. Your turn on Baton.` : `I just did ${workout.name} on Baton, ${plural(workout.minutes, 'minute')}. ${lift ? `Can you beat ${describe(lift.id, bestSet(lift.sets))} on ${lower(lift.id)}?` : 'Your turn.'}`;
        const how = store.friendView ? 'shared' : await passBaton(store, { text });
        if (app.shared(how)) app.go('passed', { ghost: unpackGhost(store.me.ghost ?? []) ?? guideGhost('squat'), gym: true, copied: how === 'copied' });
      },
      home: () => app.go('today'),
      async card(button) {
        button.disabled = true;
        await document.fonts?.ready;
        const canvas = drawGymCard(document.createElement('canvas'), {
          title: workout.name, name: store.me.name,
          rows: workout.lifts.map((l) => [EXERCISES[l.id].name, describe(l.id, bestSet(l.sets)), best.some((b) => b.id === l.id)]),
          stats: [[`${workout.minutes}`, 'minutes'], [volume ? volume.toLocaleString('en-IN') : `${sets}`, volume ? 'kg lifted' : 'sets'], [String(crewStreak(store.data.crew)), 'days together']],
        });
        app.shared(await shareImage(await cardBlob(canvas), `${workout.name}, done on Baton.`));
        button.disabled = false;
      },
    },
  };
}
