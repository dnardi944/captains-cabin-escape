export const ITEMS = {
  desk_key: {
    id: 'desk_key',
    name: 'Brass Desk Key',
    icon: '🔑',
    description: 'A small ornate brass key hidden behind the Captain’s expedition logs.'
  },
  spyglass: {
    id: 'spyglass',
    name: 'Brass Spyglass',
    icon: '🔭',
    description: 'Captain Vance’s collapsible naval spyglass for reading distant beacons.'
  },
  chart_corner: {
    id: 'chart_corner',
    name: 'Torn Chart Corner',
    icon: '🗺️',
    description: 'A weathered corner torn from the 1847 Nautical Sea Chart.'
  },
  master_key: {
    id: 'master_key',
    name: 'Cabin Master Key',
    icon: '🗝️',
    description: 'A heavy iron-and-brass master key for the aft cabin bulkhead door.'
  }
};

export function createInitialGameState() {
  return {
    started: false,
    escaped: false,
    startTime: null,
    elapsedSeconds: 0,
    hintsUsed: 0,
    swayEnabled: true,

    inventory: [],
    selectedItemId: null,

    // Puzzle flags
    logbookRead: false,
    bookshelfSolved: false,
    drawerUnlocked: false,
    spyglassUsed: false,
    safeUnlocked: false,
    chartRepaired: false,
    chestUnlocked: false,
    doorUnlocked: false,

    // Persistent dial states so player progress stays visible
    safeDials: [0, 0, 0],
    chestDials: [0, 0, 0, 0]
  };
}

export function addItemToInventory(state, itemId) {
  if (!ITEMS[itemId] || state.inventory.includes(itemId)) return false;
  state.inventory.push(itemId);
  state.selectedItemId = itemId;
  return true;
}

export function hasItem(state, itemId) {
  return state.inventory.includes(itemId);
}

/**
 * Context-aware hint system that always points to the next unsolved step.
 */
export function getContextualHint(state) {
  if (!state.logbookRead) {
    return "Begin by inspecting the open Captain's Logbook on the mahogany desk in the center of the cabin.";
  }
  if (!state.bookshelfSolved) {
    return "Check the mahogany bookshelf on the west wall. Pull the three voyage volumes in chronological order: 1832 (The Cape), 1839 (The Horn), then 1847 (The Meridian).";
  }
  if (!state.drawerUnlocked) {
    return "You have the Brass Desk Key — try opening the locked drawer on the front of the Captain's desk.";
  }
  if (!state.spyglassUsed) {
    return "Walk to the Stern Gallery Windows at the back of the cabin and use your Brass Spyglass to read the distant lighthouse rocks.";
  }
  if (!state.safeUnlocked) {
    return "Inspect the Brass Combination Safe mounted on the east wall and dial in the 3-digit lighthouse code (4 - 8 - 2).";
  }
  if (!state.chartRepaired) {
    return "Take the Torn Chart Corner to the Navigation Chart Table on the east wall to complete the 1847 Sea Chart.";
  }
  if (!state.chestUnlocked) {
    return "Inspect the Captain's Sea Chest in the north-east corner and set its 4 nautical dials to match Islands I–IV on the completed chart: Anchor, Wheel, Moon, Star.";
  }
  if (!state.doorUnlocked) {
    return "You hold the Cabin Master Key! Head to the Heavy Oak Bulkhead Door on the north wall to unlock it and escape.";
  }
  return 'The bulkhead door is open — step free!';
}
