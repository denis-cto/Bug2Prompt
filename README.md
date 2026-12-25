# Bug2Prompt: turn a browser bug into an AI debugging prompt

**Bug2Prompt is a Chrome extension (Manifest V3) that records your clicks, fetch/XHR requests, API responses and JavaScript errors, and turns them into a ready-to-paste Markdown prompt for AI coding agents** such as Cursor, Claude, ChatGPT or GitHub Copilot.

Press **Record**, reproduce the bug, press **Stop**, copy the prompt.

<p align="center">
  <img src="docs/screenshot.png" alt="Bug2Prompt Chrome extension: bug reproduction timeline with clicks, API requests and the generated AI prompt" width="760">
</p>

## What problem does it solve?

Explaining a frontend or API bug to an AI assistant usually means retyping your steps and copying requests one by one from the DevTools Network tab. The context gets lost, and the agent starts guessing.

| Without Bug2Prompt | With Bug2Prompt |
| --- | --- |
| "I clicked the button and something broke" | Exact element, selector and order of actions |
| Copying requests and responses from DevTools | Request and response bodies already in the prompt |
| Dozens of analytics and health-check calls | You tick only what matters |
| Tokens and passwords pasted by accident | Common secret fields are redacted |

## Who is it for?

- **Developers** debugging web apps with AI coding agents.
- **QA engineers** who need reproducible bug reports with network logs.
- **Tech leads and support** who want "steps to reproduce" with real API data.

## Features

- Records clicks, inputs, checkboxes, Enter and form submits.
- Captures `fetch` and `XMLHttpRequest` with request and response bodies.
- Collects JavaScript errors, unhandled rejections and `console.error`.
- Chronological timeline: choose which actions and requests go into the prompt. Alt+click toggles identical requests.
- Failed requests (4xx, 5xx, network errors) are highlighted in red.
- Page load requests are excluded by default and can be included in one click.
- "Expected behavior" and "Actual behavior" fields.
- Editable prompt, truncated bodies to save LLM context.
- Local only: no account, no server, no analytics.

## Installation

Requires Chrome 111 or newer.

1. Download or clone this repository:
   ```bash
   git clone https://github.com/denis-cto/Bug2Prompt.git
   ```
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.

## How to use

1. Open your web app and click the Bug2Prompt icon.
2. Press **Record**. Keep "Record and reload page" enabled for tabs opened before installation.
3. Reproduce the bug and press **Stop**.
4. Untick the noise, fill in expected and actual behavior.
5. Press **Copy prompt** and paste it into your AI agent.

## Example output

```text
I reproduced a bug. Below is the timeline. Find the root cause and suggest a fix.

**Expected:** Order is placed
**Actual:** Error after clicking "Place order"

### Timeline
1. [Click] button "Place order" (`button.pay-btn`)
   - POST https://shop.example.com/api/orders -> 422, 90 ms
   - Request:  {"total":80,"express":true}
   - Response: {"error":"Total mismatch: expected 95"}
```

## How it works

| File | Role |
| --- | --- |
| `interceptor.js` | Runs in the page context and observes `fetch`, XHR, SPA navigation and errors |
| `content.js` | Tracks user actions and redacts data before it is stored |
| `background.js` | Keeps the recording in `chrome.storage.session` across page reloads |
| `lib.js` | Redaction, truncation and prompt generation |
| `popup.*` | Timeline selection and prompt editor |

## Privacy and security

Data stays in your browser and leaves it only when you copy the prompt. Redaction relies mostly on field names (`password`, `token`, `secret`, `apiKey` and similar), so **review the prompt before sharing it**.

## Limitations

- WebSocket and service worker requests are not captured.
- Closed Shadow DOM and sandboxed iframes are not tracked.
- Full document form submissions are logged as actions, without their HTTP requests.

## FAQ

**How do I send network requests from Chrome to Cursor or Claude?**
Record the scenario with Bug2Prompt and paste the generated prompt into the chat.

**Is it an alternative to exporting a HAR file?**
For AI debugging, yes: the output is shorter, readable, linked to your clicks and filtered by you. It is not a full HAR export.

## По-русски

Bug2Prompt — расширение для Chrome, которое записывает клики, HTTP-запросы с ответами и ошибки JavaScript и формирует готовый промпт для ИИ-агента. Подходит для отладки веб-приложений, поиска багов и составления баг-репортов с шагами воспроизведения.

## Contributing

Issues and pull requests are welcome.
