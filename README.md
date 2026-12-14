# Patchboard

Patchboard is a small MERN issue tracker for teams that need one place to record bugs and improvements, assign ownership, and see what has been resolved.

## Features

- Create issues with a title, description, priority, status, and optional assignee.
- Recognize priority from a text badge with a red background for **High**, yellow for **Medium**, and light green for **Low**.
- Open a card to edit its details, move it between **To do**, **In progress**, and **Done**, or delete it after confirmation.
- Search titles, descriptions, and assignees. Combine a search with a priority filter.
- Slide between workflow stages with the arrows or select a stage directly. The active stage explains what to do next.
- Create and edit issues in a slide-out drawer. Saving an issue opens its destination stage.
- See each stage's share of all issues and the overall completion percentage (resolved issues divided by total issues). Search and filters affect matches while the percentages continue to describe the full workflow.
- Keep records in MongoDB so changes survive reloads and server restarts.
- Open **Details** to see when an issue was created and review the previous and new values for each edit, with the editor's name and time.
- Set an optional due date. Open issues are highlighted within three local calendar days of the deadline, on the due date, and while overdue. Marking an issue Done clears its due date and records the change in its history.

## Walkthrough

1. Select **New issue**, enter a title and your name, and add an assignee, priority, and due date as needed.
2. Open the issue by selecting its title. Set the status to **In progress** when work begins. The workflow slides to the saved stage, and the stage counts update.
3. Change the status to **Done** after verifying the fix. Overall completion recalculates and the due date clears.
4. Select **Details** to see the creator, creation time, and who changed each recorded field. The change history retains the previous due date.

## Screenshots

![Workflow slider, overall completion, color-coded priorities, and upcoming and overdue deadlines](docs/board.png)

| Issue editor | Change history | Mobile |
| --- | --- | --- |
| [Slide-out editor with due date and editor name](docs/editor.png) | [Editor attribution and an automatically cleared deadline](docs/history.png) | [Workflow and deadline labels on a phone](docs/mobile.png) |

The full gallery includes frontend workflows, source code, configuration, and integration test results. [View the complete screenshot collection on Google Drive](https://drive.google.com/drive/folders/1uMtflPovra0idwtDm329dz2E7QSvjiNn?usp=sharing)

## Architecture

React and Vite provide the interface. Node.js and Express expose a JSON API. The official MongoDB Node.js driver manages the database connection and persistence.

| Path | Responsibility |
| --- | --- |
| `src/App.jsx` | Loads issues, applies filters, computes progress and deadline labels, and navigates between stages |
| `src/IssueDialog.jsx` | Handles creation, editing, validation feedback, change history, and delete confirmation |
| `src/api.js` | Converts HTTP and response failures into messages the UI can show |
| `shared/issues.js` | Defines allowed priorities and statuses, validates input, and trims text |
| `server/app.js` | Handles CRUD routes, ObjectId validation, and JSON errors |
| `server/db.js` | Opens a MongoDB connection and creates the index used to sort the board |
| `test/issues.test.js` | Exercises the HTTP API and checks persisted data in a temporary MongoDB database |

When a user saves an issue, the dialog checks the fields and sends a JSON request. Express validates the request independently and only passes accepted fields to MongoDB. The UI updates from the saved document in the response. A single MongoDB update records changed values and editor attribution alongside the issue changes while preserving the creation timestamp.

## Setup and run

Use Node.js 22.12 or newer, npm, and either Docker Compose or an existing MongoDB server. From the repository root:

```sh
npm ci
docker compose up -d
```

Copy `.env.example` to `.env` using `cp .env.example .env` on macOS/Linux or `Copy-Item .env.example .env` in PowerShell. The default URI points to the local Compose database. For an existing MongoDB instance, set `MONGODB_URI` in `.env` and skip the Compose command. Use `MONGODB_DB` to choose the application database.

```sh
npm run seed  # optional, populates the board with sample issues
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies API calls to Express on port 3001 by default.

To serve the production build from Express:

```sh
npm run build
npm start
```

Open [localhost:3001](http://localhost:3001).

## API

| Method and route | Result |
| --- | --- |
| `GET /api/issues` | 200 and the issues, newest first |
| `POST /api/issues` | 201 and the created issue |
| `GET /api/issues/:id` | 200 and the matching issue |
| `PUT /api/issues/:id` | 200 and the updated issue |
| `DELETE /api/issues/:id` | 204 after successful deletion |

POST and PUT accept `title`, `description`, `assignee`, `status`, `priority`, `dueDate` (optional, `YYYY-MM-DD`), and `actor` (optional for API clients). Pass an empty string for a blank description, assignee, or due date. The API returns 400 for invalid input or malformed IDs, 404 for missing issues, and 413 for oversized request bodies. The editor asks for a self-reported name because the app has no accounts. Older issues retain their creation timestamp and show an unknown creator when no author was recorded.

## Testing

Run `npm test` with MongoDB available and `npm run build` to check production compilation. The integration tests create and drop a uniquely named test database. Use a local or dedicated test MongoDB instance with permission to create and drop test databases.

The suite verifies that invalid input leaves storage unchanged, accepted fields persist with trimmed values, and deleted records return 404. It also checks invalid dates, malformed JSON, oversized bodies, unknown routes, edit attribution, and the saved history when an issue moves to Done and its due date clears. Repeating an unchanged save creates no additional history entry.

A Chrome smoke test exercises slide navigation, the issue drawer, validation, combined search and priority filtering, a status change that survives page reload, completion updates, delete confirmation and cancellation, and a 390px-wide layout.

## Limitations

Patchboard is a single shared board intended for local evaluation. It has no authentication, access control, or per-user workspaces. Filtering runs in the browser and the API returns the full issue list. Concurrent edits to the same issue use last-write-wins behavior. To move an issue, edit its status in the dialog.

## AI development experience

Codex assisted with implementation and testing. The Code0 VS Code extension was opened for an architecture review, but a completed response has not yet been verified. The 3–5 completed Code0 activities required by the assessment are still pending.
