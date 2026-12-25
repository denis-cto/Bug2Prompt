# Bug2Prompt
## Screenshot

<p align="center">
  <img src="docs/screenshot.png" alt="Bug2Prompt popup: timeline with selected click and request/response, generated prompt" width="760">
</p>
## Install
1. Open `chrome://extensions`, enable Developer mode.
2. "Load unpacked" -> select this folder. 

## Use
Open the site, click the icon, **Record** (keep "Record and reload page" on for tabs opened before install), reproduce the bug, **Stop**, **Copy prompt**.

## Manual test checklist
- fetch and XHR requests appear with bodies; 4xx/5xx and network errors are marked.
- Password fields, `Authorization` headers and `token` query params show `[REDACTED]`.
- SPA navigation and full reload both appear as `[Page]`.
- Closing and reopening the popup keeps the recording.

## Limitations
- Not captured: WebSocket, service worker requests, closed Shadow DOM, sandboxed iframes.
- Full document form submits are logged as actions, their HTTP requests are not.
- Redaction is key-name based: review the prompt before sharing it.
- A request still running when the page unloads shows as "no response".
