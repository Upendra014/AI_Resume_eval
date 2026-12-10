# AI Resume Evaluator

This project has a FastAPI backend in `be` and a React/Vite frontend in `fe`.
Run both services locally to use the web app.

## Requirements

- Python 3.12 or newer
- [uv](https://docs.astral.sh/uv/)
- Node.js and npm
- A Groq API key
- Azure Blob Storage, or Azurite for local storage testing

Pinecone is only needed for the optional resume-ingestion and question-answering
endpoints (`/resumes` and `/ask`). The web app's resume evaluation flow does not
use Pinecone.

## Configure the backend

From the repository root, copy the example environment file and edit it:

```powershell
cd be
Copy-Item .env.example .env
notepad .env
```

Set `GROQ_API_KEY` and `AZURE_STORAGE_CONNECTION_STRING` in `be/.env`.
`AZURE_STORAGE_CONTAINER` defaults to `resumes`. For local testing with a
running Azurite instance, the example file documents `UseDevelopmentStorage=true`.

To use `/resumes` or `/ask`, also set `PINECONE_API_KEY` and, optionally,
`PINECONE_INDEX` (defaults to `resume`).

Install dependencies and start the API:

```powershell
uv sync
uv run fastapi dev main.py
```

The API runs at <http://localhost:8000>. Interactive API documentation is
available at <http://localhost:8000/docs>.

## Configure and run the frontend

Open a second PowerShell terminal from the repository root:

```powershell
cd fe
npm install
npm run dev
```

Open the local URL printed by Vite (usually <http://localhost:5173>). In
development, Vite forwards `/api` requests to the backend at
`http://localhost:8000`, so leave `VITE_API_URL` unset.

## Troubleshooting

- If the app says the server is offline, make sure the backend is running.
- If resume storage is unavailable, check the Azure connection string and that
  the configured storage service is reachable.
- If evaluation is unavailable, check `GROQ_API_KEY`.
- After changing `be/.env`, use the app's **Check again** button or restart the
  backend.