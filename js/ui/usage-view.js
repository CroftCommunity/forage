// The Usage data page (/usage): everything Forage has counted on this device, exactly what the
// next report carries, what each counter means, and the button that turns sharing off. The panel is
// the shared library's and shows all of what usage counting holds; this adds a title, a short
// introduction, the owner's sentence about whose promises these are, and Forage's look.
//
// The Bluesky view's page only: its Send button would break the sandbox's "Nothing leaves this device".

import { el } from '../util.js';
import { ONCE_A_DAY_NOTE, RECEIVER_SCOPE, renderPanel } from '../../vendor/pds-walker/tally/index.js';
import { usage } from '../usage/app.js';
import { REGISTRY } from '../usage/registry.js';

const INTRODUCTION = 'Forage counts how it is used: which kinds of page are opened, which actions are taken, '
  + 'roughly how long pages take to appear, and, once a day, roughly where in the world and on what kind of browser '
  + 'and device. A count is a name and a number. It never says which board, hashtag, thread or person, or who was '
  + 'reading. Everything counted is on this page, along with exactly what the next report carries. Sharing is on '
  + 'unless your browser asks sites not to share your data, or you turn it off here.';

export function usageView() {
  const { tally, sharing, destination, onChange } = usage();
  const panel = renderPanel({
    tally, sharing, registry: REGISTRY,
    destination: destination.label,
    requestNote: destination.requestNote,
    delivers: destination.delivers, // false without a receiver: the panel then says "logged", never "sent"
    countersNote: ONCE_A_DAY_NOTE,
    classes: { section: 'card', button: 'btn', primaryButton: 'btn primary', note: 'muted' },
  });
  const main = el('div', { 'data-usage': '1' },
    el('div', { class: 'card tally-section' }, el('h1', { style: 'margin-top:0' }, 'Usage data'), el('p', {}, INTRODUCTION), el('p', {}, RECEIVER_SCOPE)),
    panel.element);
  main._cleanup = onChange(() => panel.redraw()); // this visit is counted after the page is drawn
  return { main, side: null };
}
