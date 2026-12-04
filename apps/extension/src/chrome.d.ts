// Minimal Chrome extension API types (avoids @types/chrome dependency)
declare namespace chrome {
  namespace runtime {
    interface MessageSender { tab?: { id?: number; url?: string } }
    function sendMessage(message: unknown, callback?: (response: unknown) => void): void;
    function onInstalled(cb: (details: { reason: string }) => void): void;
    function onMessage(cb: (message: unknown, sender: MessageSender, sendResponse: (r?: unknown) => void) => void): void;
  }
  namespace tabs {
    function query(query: { active?: boolean; currentWindow?: boolean }, callback: (tabs: Array<{ id?: number; url?: string; title?: string }>) => void): void;
  }
  namespace action {
    function setBadgeText(details: { text: string }): void;
    function setBadgeBackgroundColor(details: { color: string }): void;
  }
}
