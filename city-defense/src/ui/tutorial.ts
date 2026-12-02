// One-time tutorial that pops the first time a player opens a new campaign.
// Names the three loss conditions and the one win condition so a new player
// knows what they're defending against. Dismissing it stores a flag in
// localStorage so it never shows again (per browser).

const SEEN_KEY = 'citydef.tutorial.seen';

export interface Tutorial {
  show(): void;
  hide(): void;
  hasSeen(): boolean;
}

export function mountTutorial(root: HTMLElement): Tutorial {
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: absolute; inset: 0;
    background: rgba(0, 0, 0, 0.78);
    display: none; align-items: center; justify-content: center;
    z-index: 25;
  `;

  const panel = document.createElement('div');
  panel.style.cssText = `
    background: linear-gradient(180deg, #2a1f15 0%, #3a2a1a 100%);
    border: 2px solid #8a6a45; color: #f0e4c8;
    padding: 1.8rem 2.2rem; max-width: 40rem;
    box-shadow: 0 0 40px rgba(0,0,0,0.9);
  `;
  panel.innerHTML = `
    <h2 style="margin:0 0 0.4rem; color:#d4a050; font-size:1.5rem;">
      Hold the city for 180 days
    </h2>
    <div style="color:#b0a080; font-style:italic; margin-bottom:1.2rem;">
      The king's army marches to relieve you. Survive until it arrives.
    </div>
    <div style="font-weight:bold; color:#e0c080; margin-bottom:0.4rem;">You lose if:</div>
    <ul style="margin:0 0 1.2rem 1.2rem; padding:0; line-height:1.55;">
      <li><b style="color:#e08060;">The keep falls</b> — the enemy captures the castle at the centre of the map.
        Build walls, man the towers, raise soldiers.</li>
      <li><b style="color:#e08060;">The granaries empty</b> — too many starve. Work the farms,
        build warehouses, ration carefully. A big army eats a lot.</li>
      <li><b style="color:#e08060;">The city revolts</b> — morale falls so low the citizens
        surrender for you. Keep taxes modest, feed people, win battles,
        keep the night watch strong.</li>
    </ul>
    <div style="color:#b0a080; font-size:0.9rem; margin-bottom:1.2rem; line-height:1.55;">
      You have <b style="color:#d4a050;">30 days to prepare</b> before the siege begins.
      Watch the siege countdown in the top-right. The ⏸ 1x 2x 4x controls at the
      bottom let you pause and speed through quiet stretches.
    </div>
  `;

  const dismiss = document.createElement('button');
  dismiss.textContent = 'Begin';
  dismiss.style.cssText = `
    background: #5a4530; color: #f0e4c8; border: 1px solid #8a6a45;
    padding: 0.6rem 1.8rem; font-family: inherit; font-size: 1rem;
    cursor: pointer; font-weight: bold;
  `;
  dismiss.addEventListener('click', () => hide());

  const neverAgain = document.createElement('label');
  neverAgain.style.cssText = `
    display: inline-flex; align-items: center; gap: 0.4rem;
    color: #b0a080; font-size: 0.85rem; margin-left: 1rem; cursor: pointer;
  `;
  const chk = document.createElement('input');
  chk.type = 'checkbox';
  chk.checked = true;
  neverAgain.append(chk, document.createTextNode("Don't show this again"));

  const footer = document.createElement('div');
  footer.style.cssText = 'display: flex; align-items: center;';
  footer.append(dismiss, neverAgain);
  panel.append(footer);

  overlay.append(panel);
  root.append(overlay);

  function show(): void { overlay.style.display = 'flex'; }
  function hide(): void {
    overlay.style.display = 'none';
    if (chk.checked) {
      try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* private mode */ }
    }
  }
  function hasSeen(): boolean {
    try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return false; }
  }

  return { show, hide, hasSeen };
}
