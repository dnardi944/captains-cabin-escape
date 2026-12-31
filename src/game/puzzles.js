import { addItemToInventory, hasItem } from './gameState.js';

export const NAUTICAL_SYMBOLS = [
  { id: 'anchor', icon: '⚓', label: 'Anchor' },
  { id: 'wheel', icon: '☸', label: 'Wheel' },
  { id: 'moon', icon: '🌙', label: 'Moon' },
  { id: 'star', icon: '🧭', label: 'Star' },
  { id: 'sun', icon: '☀️', label: 'Sun' },
  { id: 'trident', icon: '🔱', label: 'Trident' }
];

const BOOKSHELF_VOLUMES = [
  { id: 'bristol', title: 'Tides of Bristol', year: '1828', color: '#4d2b18' },
  { id: 'meridian', title: 'The Meridian', year: '1847', color: '#1b2c4b' },
  { id: 'cape', title: 'The Cape', year: '1832', color: '#701d16' },
  { id: 'arctic', title: 'Arctic Drift', year: '1844', color: '#3b243f' },
  { id: 'horn', title: 'The Horn', year: '1839', color: '#1a3d2d' }
];

const BOOKSHELF_SOLUTION = ['cape', 'horn', 'meridian'];
const SAFE_SOLUTION = [4, 8, 2];
const CHEST_SOLUTION = [0, 1, 2, 3]; // Anchor, Wheel, Moon, Star

/**
 * Renders the appropriate close-up interactive puzzle inside the modal container.
 */
export function openInteractionModal(id, context) {
  const { state, sound, modalBody, showModal, closeModal, showToast, refreshInventory, onTriggerEscape } = context;

  // --- 1. CAPTAIN'S LOGBOOK ---
  if (id === 'logbook') {
    state.logbookRead = true;
    sound.playPaper();
    modalBody.innerHTML = `
      <h2 class="modal-title">Captain Vance's Logbook · HMS Meridian</h2>
      <div class="logbook-entry">
        <div class="logbook-date">12 November 1847 — Lat. 49°14'N</div>
        <p>
          Barometer plunging fast. Should this squall jam the aft bulkhead, I have concealed
          my <strong>desk key</strong> behind the bookshelf catch. Pull my three great expedition
          ledgers in chronological order of voyage:
          <em><strong>The Cape (1832)</strong></em>,
          <em><strong>The Horn (1839)</strong></em>, and
          <em><strong>The Meridian (1847)</strong></em>.
        </p>
      </div>
      <div class="logbook-entry">
        <div class="logbook-date">14 November 1847 — Midnight Watch</div>
        <p>
          We lie hove-to off Blackrock Shoal. Through the <strong>stern gallery windows</strong>,
          the lighthouse sweeps across three carved channel markers. Without my
          <strong>brass spyglass</strong> locked in the desk drawer, no bare eye could read the
          three-digit bearing that opens my <strong>wall safe</strong>.
        </p>
      </div>
      <div class="logbook-entry">
        <div class="logbook-date">15 November 1847 — Final Entry</div>
        <p>
          I have locked the <strong>Cabin Master Key</strong> inside my sea chest.
          Only one who restores my torn <strong>1847 Nautical Chart</strong> will know the four
          symbols that release its iron hasp.
        </p>
      </div>
    `;
    showModal();
    return;
  }

  // --- 2. MAHOGANY BOOKSHELF PUZZLE ---
  if (id === 'bookshelf') {
    sound.playClick();
    if (state.bookshelfSolved) {
      modalBody.innerHTML = `
        <h2 class="modal-title">Captain's Mahogany Bookshelf</h2>
        <p class="story-lead" style="margin-bottom:8px;">
          The secret brass catch behind <em>The Cape</em>, <em>The Horn</em>, and <em>The Meridian</em>
          has already sprung open. You retrieved the <strong>Brass Desk Key</strong> from the hidden niche.
        </p>
      `;
      showModal();
      return;
    }

    let pulled = [];

    const renderShelf = (statusMsg = 'Pull the three expedition volumes in chronological order.') => {
      modalBody.innerHTML = `
        <h2 class="modal-title">Captain's Mahogany Bookshelf</h2>
        <p style="font-size:1.05rem;">Five gold-embossed leather ledgers sit looser than the rest along the eye-level shelf.</p>
        <div class="bookshelf-grid">
          ${BOOKSHELF_VOLUMES.map((b) => {
            const isPulled = pulled.includes(b.id);
            return `
              <button class="book-spine ${isPulled ? 'pulled' : ''}" data-book="${b.id}" style="background:${b.color};">
                <span class="book-title">${b.title}</span>
                <span class="book-year">${b.year}</span>
              </button>
            `;
          }).join('')}
        </div>
        <div class="puzzle-status">${statusMsg}</div>
      `;

      modalBody.querySelectorAll('.book-spine').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bookId = btn.dataset.book;
          if (pulled.includes(bookId)) return;
          sound.playClick();
          pulled.push(bookId);

          const step = pulled.length - 1;
          if (BOOKSHELF_SOLUTION[step] !== bookId) {
            sound.playLocked();
            pulled = [];
            renderShelf('The brass catch resists and snaps the volumes back. Check the Logbook dates carefully.');
            return;
          }

          if (pulled.length === BOOKSHELF_SOLUTION.length) {
            state.bookshelfSolved = true;
            addItemToInventory(state, 'desk_key');
            refreshInventory();
            sound.playUnlock();
            sound.playPickup();
            showToast('Secret niche opened! Collected: Brass Desk Key.');
            modalBody.innerHTML = `
              <h2 class="modal-title">Secret Compartment Opened!</h2>
              <p class="story-lead">
                With a resonant mechanical <em>clunk</em>, the mahogany backing slides inward—revealing
                a velvet-lined recess holding the <strong>Brass Desk Key</strong>!
              </p>
              <div class="modal-actions">
                <button class="primary-btn" id="btn-shelf-done">Take Key &amp; Continue</button>
              </div>
            `;
            document.getElementById('btn-shelf-done').addEventListener('click', closeModal);
          } else {
            renderShelf(`A brass tumbler clicks into place (${pulled.length} of 3)...`);
          }
        });
      });
    };

    renderShelf();
    showModal();
    return;
  }

  // --- 3. CAPTAIN'S DESK DRAWER ---
  if (id === 'desk_drawer') {
    if (state.drawerUnlocked) {
      sound.playClick();
      showToast('The desk drawer is already open and empty.');
      return;
    }

    if (hasItem(state, 'desk_key')) {
      state.drawerUnlocked = true;
      addItemToInventory(state, 'spyglass');
      refreshInventory();
      sound.playUnlock();
      sound.playPickup();
      showToast('Unlocked the desk drawer with the Brass Desk Key! Found: Brass Spyglass.');
      return;
    }

    sound.playLocked();
    showToast("The desk drawer is locked. You'll need a small brass key.");
    return;
  }

  // --- 4. STERN GALLERY WINDOW & SPYGLASS VIEW ---
  if (id === 'stern_window') {
    if (!hasItem(state, 'spyglass')) {
      sound.playClick();
      modalBody.innerHTML = `
        <h2 class="modal-title">Stern Gallery Window</h2>
        <p class="story-lead">
          Rain lashes the leaded panes as the <em>HMS Meridian</em> rolls in the dark swell.
          Far across the churning water, a lighthouse beam sweeps across a jagged rocky islet—but
          the markings painted along its rocks are far too distant to make out with the naked eye.
        </p>
        <p class="puzzle-status">If only you had Captain Vance's Brass Spyglass...</p>
      `;
      showModal();
      return;
    }

    state.spyglassUsed = true;
    sound.playBrassDial();
    modalBody.innerHTML = `
      <h2 class="modal-title">Through the Brass Spyglass</h2>
      <p style="text-align:center; font-size:1.05rem;">
        Focusing the brass lenses on Blackrock Lighthouse brings three illuminated channel markers into crisp view:
      </p>
      <div class="spyglass-stage">
        <svg class="spyglass-svg" viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="beaconGlow" cx="50%" cy="34%" r="48%">
              <stop offset="0%" stop-color="#fff0b3" stop-opacity="0.72"/>
              <stop offset="50%" stop-color="#ffd26a" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#09131f" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <!-- Stormy sky & moon -->
          <rect width="360" height="360" fill="#091422"/>
          <circle cx="90" cy="86" r="24" fill="#dce7f5" opacity="0.85"/>
          <circle cx="180" cy="122" r="145" fill="url(#beaconGlow)"/>

          <!-- Sweeping light beams -->
          <polygon points="180,112 20,215 20,145" fill="#ffe59b" opacity="0.16"/>
          <polygon points="180,112 340,215 340,145" fill="#ffe59b" opacity="0.16"/>

          <!-- Lighthouse tower -->
          <polygon points="164,126 196,126 206,228 154,228" fill="#cfc7b4" stroke="#2a241d" stroke-width="2"/>
          <rect x="160" y="154" width="40" height="16" fill="#7d231a"/>
          <rect x="157" y="192" width="46" height="16" fill="#7d231a"/>
          <rect x="166" y="102" width="28" height="24" fill="#ffe794" stroke="#3a2c17" stroke-width="3"/>
          <polygon points="160,102 180,82 200,102" fill="#2b2620"/>

          <!-- Rocky shoals -->
          <path d="M25,270 Q75,210 130,255 Q180,210 230,255 Q290,212 340,275 L360,360 L0,360 Z" fill="#18202a"/>

          <!-- Three Carved Harbor Bearing Plaques: 4 - 8 - 2 -->
          <g transform="translate(86,256)">
            <rect x="-24" y="-24" width="48" height="48" rx="4" fill="#2e2114" stroke="#e4ba64" stroke-width="2.5"/>
            <text x="0" y="11" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-size="30" font-weight="700" fill="#ffdf8e">4</text>
          </g>
          <g transform="translate(180,248)">
            <rect x="-24" y="-24" width="48" height="48" rx="4" fill="#2e2114" stroke="#e4ba64" stroke-width="2.5"/>
            <text x="0" y="11" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-size="30" font-weight="700" fill="#ffdf8e">8</text>
          </g>
          <g transform="translate(274,256)">
            <rect x="-24" y="-24" width="48" height="48" rx="4" fill="#2e2114" stroke="#e4ba64" stroke-width="2.5"/>
            <text x="0" y="11" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-size="30" font-weight="700" fill="#ffdf8e">2</text>
          </g>

          <!-- Waves foreground -->
          <path d="M0,305 Q60,290 120,305 T240,305 T360,305 L360,360 L0,360 Z" fill="#0d2338" opacity="0.88"/>

          <!-- Optical brass crosshair -->
          <line x1="180" y1="0" x2="180" y2="360" stroke="#e0b865" stroke-opacity="0.22" stroke-width="1"/>
          <line x1="0" y1="180" x2="360" y2="180" stroke="#e0b865" stroke-opacity="0.22" stroke-width="1"/>
          <circle cx="180" cy="180" r="142" fill="none" stroke="#e0b865" stroke-opacity="0.25" stroke-width="1.5"/>
        </svg>
      </div>
      <div class="puzzle-status">Channel Bearing: <strong>4 · 8 · 2</strong> (Left to Right)</div>
    `;
    showModal();
    return;
  }

  // --- 5. BRASS COMBINATION SAFE (3-DIGIT DIAL) ---
  if (id === 'brass_safe') {
    sound.playClick();
    if (state.safeUnlocked) {
      modalBody.innerHTML = `
        <h2 class="modal-title">Brass Combination Safe</h2>
        <p class="story-lead" style="margin-bottom:8px;">
          The safe door stands open. You already collected the <strong>Torn Chart Corner</strong> from inside.
        </p>
      `;
      showModal();
      return;
    }

    const renderSafe = (status = 'Turn the three brass dials to the harbor bearing and pull the latch.') => {
      modalBody.innerHTML = `
        <h2 class="modal-title">Captain's Brass Combination Safe</h2>
        <p style="font-size:1.05rem;">Three heavy numbered brass wheels guard the iron vault door.</p>
        <div class="dial-row">
          ${state.safeDials
            .map(
              (val, idx) => `
            <div class="brass-dial">
              <div class="dial-sublabel">DIAL ${idx + 1}</div>
              <button class="dial-btn" data-dial="${idx}" data-delta="1">▲</button>
              <div class="dial-value">${val}</div>
              <button class="dial-btn" data-dial="${idx}" data-delta="-1">▼</button>
            </div>
          `
            )
            .join('')}
        </div>
        <div class="puzzle-status">${status}</div>
        <div class="modal-actions">
          <button id="btn-safe-try" class="primary-btn">Turn Latch</button>
        </div>
      `;

      modalBody.querySelectorAll('.dial-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.dial);
          const delta = Number(btn.dataset.delta);
          state.safeDials[idx] = (state.safeDials[idx] + delta + 10) % 10;
          sound.playBrassDial();
          renderSafe();
        });
      });

      document.getElementById('btn-safe-try').addEventListener('click', () => {
        const match = state.safeDials.every((v, i) => v === SAFE_SOLUTION[i]);
        if (match) {
          state.safeUnlocked = true;
          addItemToInventory(state, 'chart_corner');
          refreshInventory();
          sound.playUnlock();
          sound.playPickup();
          showToast('Safe unlocked! Collected: Torn Chart Corner.');
          modalBody.innerHTML = `
            <h2 class="modal-title">Safe Unlocked!</h2>
            <p class="story-lead">
              The iron bolts retract with a heavy metallic thud. Inside rests a carefully rolled
              <strong>Torn Chart Corner</strong> belonging to the 1847 Nautical Sea Chart!
            </p>
            <div class="modal-actions">
              <button id="btn-safe-done" class="primary-btn">Take Chart Corner</button>
            </div>
          `;
          document.getElementById('btn-safe-done').addEventListener('click', closeModal);
        } else {
          sound.playLocked();
          renderSafe('The iron latch will not budge. Check the lighthouse bearing through the spyglass.');
        }
      });
    };

    renderSafe();
    showModal();
    return;
  }

  // --- 6. 1847 NAUTICAL SEA CHART (CHART TABLE) ---
  if (id === 'chart_table') {
    sound.playPaper();

    const renderChart = () => {
      const repaired = state.chartRepaired;
      const canRepair = !repaired && hasItem(state, 'chart_corner');

      modalBody.innerHTML = `
        <h2 class="modal-title">1847 Nautical Sea Chart · Four Isles</h2>
        <p style="font-size:1.05rem;">
          Captain Vance inked four numbered islands along the Meridian's passage—matching the four dials of his sea chest.
        </p>
        <div class="chart-board">
          <div class="chart-grid">
            <div class="chart-island">
              <div class="chart-numeral">ISLAND I</div>
              <div class="chart-symbol">⚓</div>
              <div class="chart-caption">Anchor Shoal</div>
            </div>
            <div class="chart-island">
              <div class="chart-numeral">ISLAND II</div>
              <div class="chart-symbol">☸</div>
              <div class="chart-caption">Helmsman's Reef</div>
            </div>
            ${
              repaired
                ? `
              <div class="chart-island">
                <div class="chart-numeral">ISLAND III</div>
                <div class="chart-symbol">🌙</div>
                <div class="chart-caption">Crescent Atoll</div>
              </div>
              <div class="chart-island">
                <div class="chart-numeral">ISLAND IV</div>
                <div class="chart-symbol">🧭</div>
                <div class="chart-caption">Meridian Star</div>
              </div>
            `
                : `
              <div class="chart-island torn">
                <div class="chart-numeral">ISLAND III</div>
                <div class="chart-symbol">?</div>
                <div class="chart-caption">Corner Torn Away</div>
              </div>
              <div class="chart-island torn">
                <div class="chart-numeral">ISLAND IV</div>
                <div class="chart-symbol">?</div>
                <div class="chart-caption">Corner Torn Away</div>
              </div>
            `
            }
          </div>
        </div>
        ${
          canRepair
            ? `<div class="modal-actions"><button id="btn-repair-chart" class="primary-btn">Place Torn Chart Corner</button></div>`
            : `<div class="puzzle-status">${
                repaired
                  ? 'Full Sequence (I → IV): <strong>Anchor · Wheel · Moon · Star</strong>'
                  : 'The lower half of the parchment has been torn off and hidden somewhere safe.'
              }</div>`
        }
      `;

      const repairBtn = document.getElementById('btn-repair-chart');
      if (repairBtn) {
        repairBtn.addEventListener('click', () => {
          state.chartRepaired = true;
          sound.playPaper();
          sound.playUnlock();
          showToast('Sea Chart restored! Islands I–IV reveal the Sea Chest combination.');
          renderChart();
        });
      }
    };

    renderChart();
    showModal();
    return;
  }

  // --- 7. CAPTAIN'S SEA CHEST (4-SYMBOL NAUTICAL LOCK) ---
  if (id === 'sea_chest') {
    sound.playClick();
    if (state.chestUnlocked) {
      modalBody.innerHTML = `
        <h2 class="modal-title">Captain's Sea Chest</h2>
        <p class="story-lead" style="margin-bottom:8px;">
          The heavy oak chest lid is open, gleaming with gold sovereigns. You already took the
          <strong>Cabin Master Key</strong>.
        </p>
      `;
      showModal();
      return;
    }

    const renderChest = (status = 'Align the four nautical emblems (I → IV) from the 1847 Sea Chart.') => {
      modalBody.innerHTML = `
        <h2 class="modal-title">Captain's Sea Chest · 4-Symbol Lock</h2>
        <p style="font-size:1.05rem;">Four engraved brass tumblers seal the curved oak lid.</p>
        <div class="dial-row">
          ${state.chestDials
            .map((symIdx, idx) => {
              const sym = NAUTICAL_SYMBOLS[symIdx];
              const roman = ['I', 'II', 'III', 'IV'][idx];
              return `
                <div class="brass-dial">
                  <div class="dial-sublabel">ISLAND ${roman}</div>
                  <button class="dial-btn" data-cdial="${idx}" data-delta="1">▲</button>
                  <div class="dial-value" title="${sym.label}">${sym.icon}</div>
                  <div class="dial-sublabel">${sym.label}</div>
                  <button class="dial-btn" data-cdial="${idx}" data-delta="-1">▼</button>
                </div>
              `;
            })
            .join('')}
        </div>
        <div class="puzzle-status">${status}</div>
        <div class="modal-actions">
          <button id="btn-chest-try" class="primary-btn">Release Iron Hasp</button>
        </div>
      `;

      modalBody.querySelectorAll('.dial-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.cdial);
          const delta = Number(btn.dataset.delta);
          state.chestDials[idx] =
            (state.chestDials[idx] + delta + NAUTICAL_SYMBOLS.length) % NAUTICAL_SYMBOLS.length;
          sound.playBrassDial();
          renderChest();
        });
      });

      document.getElementById('btn-chest-try').addEventListener('click', () => {
        const match = state.chestDials.every((v, i) => v === CHEST_SOLUTION[i]);
        if (match) {
          state.chestUnlocked = true;
          addItemToInventory(state, 'master_key');
          refreshInventory();
          sound.playUnlock();
          sound.playPickup();
          showToast('Sea Chest opened! Collected: Cabin Master Key!');
          modalBody.innerHTML = `
            <h2 class="modal-title">The Sea Chest Opens!</h2>
            <p class="story-lead">
              The iron hasp snaps free and the heavy oak lid creaks upward. Resting atop a velvet
              pouch of sovereigns lies the ornate <strong>Cabin Master Key</strong>!
            </p>
            <div class="modal-actions">
              <button id="btn-chest-done" class="primary-btn">Take Master Key</button>
            </div>
          `;
          document.getElementById('btn-chest-done').addEventListener('click', closeModal);
        } else {
          sound.playLocked();
          renderChest('The brass tumblers jam. Consult all four islands on the completed Nautical Chart.');
        }
      });
    };

    renderChest();
    showModal();
    return;
  }

  // --- 8. HEAVY OAK BULKHEAD DOOR (FINALE) ---
  if (id === 'cabin_door') {
    if (state.doorUnlocked) {
      return;
    }
    if (hasItem(state, 'master_key')) {
      state.doorUnlocked = true;
      sound.playUnlock();
      showToast('The Cabin Master Key turns smoothly! The heavy oak bulkhead swings open...');
      onTriggerEscape();
    } else {
      sound.playLocked();
      showToast('The heavy oak bulkhead door is bolted tight. You need the Cabin Master Key.');
    }
    return;
  }

  // --- 9. FLAVOR INTERACTABLES ---
  if (id === 'globe') {
    sound.playBrassDial();
    showToast('You spin the antique terrestrial globe. Brass meridians whisper of distant oceans.');
    return;
  }

  if (id === 'painting') {
    sound.playClick();
    modalBody.innerHTML = `
      <h2 class="modal-title">Oil Painting · HMS Meridian (1842)</h2>
      <p class="story-lead">
        A weathered canvas depicting the three-masted frigate <em>HMS Meridian</em> cutting through
        a moonlit Atlantic swell. A small brass plaque below reads:
        <em>"Commanded by Capt. Alistair Vance — True North Never Lies."</em>
      </p>
    `;
    showModal();
  }
}
