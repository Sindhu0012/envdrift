# Code0 development log

How I used the **Code0 (CodeZero) VS Code extension** while building and reviewing EnvDrift. For each task: what I asked or opened, what Code0 showed, what I checked myself, and the result.

---

## 1. Understanding the request flow (Chat)
- **Asked Code0:** "Explain how a request to GET /api/projects/:id/check flows through this server, from route to response." (CodeZero Chat, OpenRouter free model)
- **What it said:** The repository was not indexed yet, so Code0 explored my local files by itself, read `routes/projects.js` and `driftController.js`, and explained the flow: route (line 37) with query validation → `checkDeploy` → `buildReport` (`findProjectOr404`, `latestSnapshot`, `computeDrift`) → 200 if ready, 422 if blocked.
- **What I verified myself:** I opened both files. Line 37 and the response `res.status(ready ? 200 : 422)` are correct. But Code0 missed three things: (1) the route is mounted in `app.js` at `/api/projects`, after Helmet and the rate limiter; (2) `validate()` also checks the project id format, so a bad id gets 400; (3) an unknown environment gives 404, and thrown errors go to `errorHandler.js`.
- **Result:** Correct for the main path, incomplete for the error paths. I used it as a starting map and filled the gaps from the code. Lesson: check AI explanations against the error handling, not only the happy path.

## 2. Finding out I was in the wrong copy of the project (Git Tree)
- **Opened:** CodeZero **Git Tree** on my second laptop (Windows).
- **What it showed:** No commit history at all, and "10 uncommitted changes": every file was marked as new.
- **What I verified myself:** The folder was `envdrift-main`. I had downloaded the repository as a ZIP from GitHub, which has no Git history and no remote. I cloned the real repository with `git clone https://github.com/Sindhu0012/envdrift.git`.
- **Result:** In the cloned folder, Git Tree shows my real history (for example `59cd049` "Add EnvDrift API…", 23 files changed, with author and date), and I can commit and push from this laptop. Without this I would have edited a copy that could never be pushed.

## 3. Indexing the repository (Functions)
- **Opened:** CodeZero **Functions** and **Files**.
- **What it showed:** In the ZIP copy: "This checkout has no remote code0 recognises, so it is not one of the organisation's indexed repositories." In the cloned copy: "Nothing indexed for sindhu0012/envdrift yet." After I added the repository (**Files → Add a repository**), it showed **57 indexed**, and Functions listed "9 features · Express/Fastify", grouped by folder (`server/src/controllers` 4 files, `middleware` 3 files, `models` 3 files, `client/src/components` 8 files).
- **What I verified myself:** The folder counts match my code: 4 controllers (drift, environment, project, snapshot), 3 middleware (errorHandler, notFound, validate) and 3 models (Environment, Project, Snapshot). It also correctly detected that the backend is Express.
- **Result:** I learned that Code0's tracing and graph need an indexed Git repository with a remote, while the chat can still explore local files without an index (task 1).

## 4. Checking the architecture (Graph)
- **Opened:** CodeZero **Graph** (Modules view).
- **What it showed:** 14 nodes and 19 edges in two separate clusters, **client** and **server**, with the note "no service-to-service edges found". Inside the server cluster, `routes` connects to `controllers`, `middleware`, `validation` and `services`.
- **What I verified myself:** The two clusters are correct: the React client never imports server code. It talks to the server only over HTTP (`fetch('/api' + path)` in `client/src/api/client.js`), and a static import graph cannot see that link. The server links match the `require` lines at the top of `routes/projects.js`.
- **Result:** The graph confirmed the layered structure I intended (routes → controllers → services → models) and that the frontend and backend are cleanly separated. It also taught me a limit of static graphs: HTTP calls between client and server don't appear as edges.
