// MV3 service worker: keeps the badge in sync with the clip count.
import { ClipMapStore } from 'clipmap-core';

const store = ClipMapStore.withIndexedDB('clipmap');

async function refreshBadge(): Promise<void> {
  try {
    const map = await store.load();
    chrome.action.setBadgeText({ text: map.clips.length > 0 ? String(Math.min(map.clips.length, 99)) : '' });
    chrome.action.setBadgeBackgroundColor({ color: '#4f46e5' });
  } catch {
    // storage unavailable; ignore
  }
}

chrome.runtime.onInstalled(() => {
  void refreshBadge();
});

// Refresh badge whenever the popup writes (popup sends a message after save).
chrome.runtime.onMessage?.(() => {
  void refreshBadge();
});

void refreshBadge();
