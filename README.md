# Patchboard

Patchboard is a small MERN issue tracker for teams that need one place to record bugs and improvements, assign ownership, and see what has been resolved.

## Features

- Create issues with a title, description, priority, status, and optional assignee.
- Open a card to edit its details, move it between **To do**, **In progress**, and **Done**, or delete it after confirmation.
- Search titles, descriptions, and assignees. Combine a search with a priority filter.
- Switch between board and list layouts. The progress bar reflects the full board.
- Keep records in MongoDB so changes survive reloads and server restarts.

## Screenshots

![Patchboard with sample issues in three status columns](docs/board.png)

[View the mobile layout](docs/mobile.png)

## Architecture

React and Vite provide the interface. Node.js and Express expose a JSON API. The official MongoDB Node.js driver manages the database connection and persistence.

| Path | Responsibility |
| --- | --- |
| `src/App.jsx` | Loads issues, applies filters, and updates the board after successful API calls |
| `src/IssueDialog.jsx` | Handles issue creation, editing, validation feedback, and delete confirmation |
| `src/api.js` | Converts HTTP and response failures into messages the UI can show |
| `shared/issues.js` | Defines allowed priorities and statuses, validates input, and trims text |
| `server/app.js` | Handles CRUD routes, ObjectId validation, and JSON errors |
| `server/db.js` | Opens a MongoDB connection and creates the index used to sort the board |
| `test/issues.test.js` | Exercises the HTTP API and checks persisted data in a temporary MongoDB database |

When a user saves an issue, the dialog checks the fields and sends a JSON request. Express validates the request independently and only passes accepted fields to MongoDB. The UI updates from the saved document in the response. Editing updates the issue in a single MongoDB operation and preserves its creation timestamp.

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

POST and PUT accept `title`, `description`, `assignee`, `status`, and `priority`. Pass an empty string for a blank description or assignee. The API returns 400 for invalid input or malformed IDs, 404 for missing issues, and 413 for oversized request bodies.

## Testing

Run `npm test` with MongoDB available and `npm run build` to check production compilation. The integration tests create and drop a uniquely named test database. Use a local or dedicated test MongoDB instance with permission to create and drop test databases.

The suite verifies that invalid input leaves storage unchanged, accepted fields persist with trimmed values, updates preserve the creation timestamp, and deleted records return 404. It also checks empty lists, malformed JSON, oversized bodies, and unknown routes.

A Chrome smoke test exercised form validation, issue creation, combined search and priority filtering, list mode, a status change that survived page reload, delete confirmation and cancellation, and a 390px-wide layout. The screenshots use the same seeded build.

## Limitations

Patchboard is a single shared board intended for local evaluation. It has no authentication, access control, or per-user workspaces. Filtering runs in the browser and the API returns the full issue list. Concurrent edits to the same issue use last-write-wins behavior. To move an issue, edit its status in the dialog.

## AI development experience

Codex assisted with implementation and testing. The Code0 VS Code extension was opened for an architecture review, but a completed response has not yet been verified. The 3–5 completed Code0 activities required by the assessment are still pending.
