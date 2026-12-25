# BriefReady — Gemini-powered project brief builder

A working full-stack starter app that turns one pasted client request into an editable project brief. It uses the Gemini API on the server, so the API key is never sent to the browser.

## Requirements

- Node.js 20 or newer
- A Google AI Studio API key: https://aistudio.google.com/apikey
- Internet access for the server to call Gemini

## Run locally

1. Extract this folder.
2. Open a terminal in the `briefready-gemini` folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Create your local environment file:

   **Windows PowerShell:**
   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS / Linux:**
   ```bash
   cp .env.example .env
   ```

5. Open `.env` and replace `replace_with_your_google_ai_studio_key` with your own key. Do not add quotes and do not share or commit this file.
6. Start the server:

   ```bash
   npm start
   ```

7. Open http://localhost:3000

## Configuration

- `GEMINI_API_KEY`: required. Keep it only in `.env` or your hosting provider's server-side environment variables.
- `GEMINI_MODEL`: defaults to `gemini-3.5-flash-lite`. If that model is not enabled for your account, set this to a Flash model available in your Google AI Studio project.
- `PORT`: defaults to `3000`.

## What the app does

- Sends the original request to Gemini for structured analysis.
- Extracts Confirmed, Unclear and Missing requirements.
- Requires verbatim source quotes for Confirmed and Unclear items.
- Server-checks that evidence quotes are literal substrings of the original request; unsupported evidence items are removed from those categories.
- Flags vague terms and generates prioritised client questions.
- Generates an editable brief, checklist and separate AI recommendations.
- Keeps recommendations out of confirmed scope.
- Supports copying the brief/questions and exporting the brief as a text file.

## Important product guardrails

The model is instructed not to invent requirements. The generated brief contains only confirmed scope; unresolved items are marked `To be confirmed`. AI recommendations are displayed separately and must not be treated as client-approved scope.

This is a hackathon-ready starter, not a production deployment. Before public launch, add rate limiting, request logging that excludes client text, abuse protection, authentication if needed, and an explicit privacy/retention policy. Free-tier API quotas and data-use terms can change; check Google's current terms before sending confidential client material.

## Contribution Guidelines

BriefReady follows a branch-based development workflow.

- `main`: Stable application code.
- `develop`: Integration branch.
- `feature/*`: New functionality.
- `fix/*`: Bug fixes.
- `docs/*`: Documentation improvements.

### Pull Request Process

1. Create a branch from `develop`.
2. Make a focused change.
3. Test the change locally.
4. Commit using a descriptive message.
5. Open a pull request targeting `develop`.
6. Review and merge after approval.
