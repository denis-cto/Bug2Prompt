# Bug2Prompt

**Record user actions, URLs, and HTTP requests/responses in Chrome, and turn them into a structured debugging prompt for AI agents.**

Instead of manually digging through Chrome DevTools, copying request payloads, and explaining which buttons you clicked, **Bug2Prompt** captures the entire bug reproduction flow in one click and formats it for **Cursor, Claude Code, ChatGPT, Windsurf**, or any other LLM.

---

## ✨ Why Bug2Prompt?

When debugging with an AI coding agent, context is everything. Pasting a single error message rarely explains *how* the app got into that state. 

Bug2Prompt bridges the gap between your browser session and your AI assistant by linking **UI interactions** directly to the **network traffic** they trigger.

### Example Generated Prompt

> **Context:** Debugging an issue on `https://example.com`
> 
> **Steps & Network Timeline:**
> 1. **[Navigated]** to `https://example.com`
> 2. **[Clicked]** button `"Apply Promo"` (`#apply-promo-btn`)
>    - `POST /api/v1/cart/promo` → `200 OK`
>    - **Request:** `{"code": "SAVE20"}`
>    - **Response:** `{"discount": 20, "total": 80}`
> 3. **[Toggled]** checkbox `"Express Delivery"` (`input[name="express"]` → `checked: true`)
> 4. **[Clicked]** button `"Pay Now"` (`button.submit-order`)
>    - `POST /api/v1/orders` → `422 Unprocessable Entity`
>    - **Request:** `{"total": 80, "express": true}`
>    - **Response:** `{"error": "total_mismatch", "expected": 95}`
> 
> **Task:** Analyze the sequence of actions and API payloads above and identify why the request failed.

---

## 🚀 Features

- **One-Click Recording:** Hit **Record**, reproduce the issue, and hit **Stop**.
- **DOM Action Tracking:** Automatically captures clicks, form submissions, input changes, checkbox toggles, and URL transitions.
- **Full HTTP Inspection:** Captures `fetch` and `XMLHttpRequest` calls including methods, endpoints, status codes, request payloads, and response bodies.
- **Zero-Config AI Formatting:** Outputs clean Markdown ready to paste straight into your IDE or chat window.
- **Local-First:** No external servers or telemetry. Everything is processed in your browser.

---

## 📦 Installation

### From Chrome Web Store
*(Add your Chrome Web Store link here once published)*

### Load Unpacked (Developer Mode)
1. Clone this repository:
   ```bash
   git clone https://github.com
   ```
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the project directory (or `dist/` folder if built).

---

## 🛠️ Usage

1. Open the web page you want to debug.
2. Click the **Bug2Prompt** extension icon and press **Record**.
3. Perform the actions that trigger the bug (click buttons, switch toggles, submit forms).
4. Click **Stop**.
5. Click **Copy Prompt** and paste it into your AI agent to diagnose the bug.

---

## 🔒 Privacy & Security

Bug2Prompt runs completely locally in your browser. Recorded network payloads and DOM events are stored in memory/local storage solely to generate your prompt and are never transmitted to any third-party server. *(Tip: Review copied prompts for sensitive tokens or passwords before pasting into cloud LLMs).*

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com).

## 📄 License

MIT
