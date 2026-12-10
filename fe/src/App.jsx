import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL ?? "/api";
const ALLOWED_EXTENSIONS = [".pdf", ".txt"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_JOB_DESCRIPTION_CHARS = 10_000;

const BANDS = [
  { from: 0, to: 50, label: "Needs a rewrite" },
  { from: 50, to: 70, label: "Needs work" },
  { from: 70, to: 90, label: "Solid" },
  { from: 90, to: 101, label: "Ready to send" },
];

function validateFile(file) {
  const name = file.name.toLowerCase();
  if (!ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext))) return "Choose a PDF or TXT file.";
  if (file.size === 0) return "This file is empty. Choose another one.";
  if (file.size > MAX_FILE_BYTES) return "This file is larger than 5 MB. Choose a smaller one.";
  return null;
}

function serviceMessage(status) {
  if (status.state === "checking") return "Still checking the server. Please wait a moment, then try again.";
  if (status.state === "offline") {
    return "Can't reach the API at localhost:8000. In a terminal, run “uv run fastapi dev main.py” from the be folder. Set GROQ_API_KEY and AZURE_STORAGE_CONNECTION_STRING in be/.env, then check again.";
  }
  if (!status.storage) {
    return "Resume storage isn't configured or reachable. Check AZURE_STORAGE_CONNECTION_STRING in be/.env.";
  }
  return "Resume evaluation isn't available. Check GROQ_API_KEY in be/.env.";
}

async function errorMessage(response) {
  try {
    const body = await response.json();
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail)) return body.detail.map((d) => d.msg).join(". ");
  } catch {
    // The response wasn't JSON.
  }
  return `Request failed with status ${response.status}.`;
}

function formatSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function App() {
  const [status, setStatus] = useState({ state: "checking" });
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [jobDescription, setJobDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  async function checkStatus() {
    setStatus({ state: "checking" });
    try {
      const response = await fetch(`${API_URL}/status`);
      if (!response.ok) throw new Error();
      const body = await response.json();
      setStatus({ state: body.storage && body.evaluator ? "ready" : "unavailable", ...body });
    } catch {
      setStatus({ state: "offline" });
    }
  }

  useEffect(() => {
    checkStatus();
  }, []);

  function pickFile(picked) {
    if (!picked) return;
    const problem = validateFile(picked);
    setFileError(problem);
    setFile(problem ? null : picked);
    setError(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!file) return;
    if (status.state !== "ready") {
      setError(serviceMessage(status));
      return;
    }

    setSubmitting(true);
    setError(null);
    setResult(null);
    const form = new FormData();
    form.append("file", file);
    if (jobDescription.trim()) form.append("job_description", jobDescription.trim());
    try {
      const response = await fetch(`${API_URL}/evaluate`, { method: "POST", body: form });
      if (!response.ok) {
        setError(await errorMessage(response));
        if (response.status === 503) checkStatus();
        return;
      }
      setResult((await response.json()).evaluation);
    } catch {
      setError("Can't reach the API. Start the backend, then use Check again.");
      setStatus({ state: "offline" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page">
      <div className="app-shell">
        <header className="app-header">
          <a className="brand" href="#" aria-label="Resume review home">
            <span className="brand-mark" aria-hidden="true">R</span>
            <span>resumely</span>
          </a>
          <span className="header-caption">AI resume review</span>
          <span className="file-badge">PDF or TXT <span aria-hidden="true">·</span> 5 MB max</span>
        </header>

        <main className="workspace">
          <section className="page-intro">
            <p className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT STEP, MADE CLEAR</p>
            <h1>Get a clearer view of your <span>resume.</span></h1>
            <p>Upload your resume for a score and practical feedback. Add a job description for a role-specific match.</p>
          </section>

          <div className="layout">
            <form className="sheet form" onSubmit={handleSubmit} noValidate>
              <div className="form-heading">
                <span className="form-step">01</span>
                <div><h2>Share your resume</h2><p>PDF or TXT, up to 5 MB</p></div>
              </div>
              <StatusNotice
                status={status}
                onRetry={() => {
                  setError(null);
                  checkStatus();
                }}
              />

              <div className="field">
                <span className="field-label" id="resume-label">Resume file</span>
                <label
                  className={`dropzone${dragging ? " is-dragging" : ""}${file ? " has-file" : ""}${
                    fileError ? " has-error" : ""
                  }`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    pickFile(event.dataTransfer.files[0]);
                  }}
                >
                  <input
                    type="file"
                    accept=".pdf,.txt,application/pdf,text/plain"
                    aria-labelledby="resume-label"
                    aria-describedby="resume-hint"
                    aria-invalid={Boolean(fileError)}
                    onChange={(event) => pickFile(event.target.files[0])}
                  />
                  <span className="upload-icon" aria-hidden="true">↑</span>
                  {file ? (
                    <>
                      <span className="dropzone-title">{file.name}</span>
                      <span className="dropzone-hint" id="resume-hint">
                        {formatSize(file.size)}. Choose or drop another file to replace it.
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="dropzone-title">Drop your resume here</span>
                      <span className="dropzone-hint" id="resume-hint">
                        or <span className="browse-link">browse files</span>
                      </span>
                    </>
                  )}
                </label>
                {fileError && <p className="field-error" role="alert">{fileError}</p>}
              </div>

              <div className="field">
                <label className="field-label" htmlFor="job-description">
                  Job description <span className="optional">Optional</span>
                </label>
                <textarea
                  id="job-description"
                  rows={4}
                  maxLength={MAX_JOB_DESCRIPTION_CHARS}
                  placeholder="Paste the job posting to see how well you match."
                  value={jobDescription}
                  onChange={(event) => setJobDescription(event.target.value)}
                />
                <span className="counter">
                  {jobDescription.length.toLocaleString()} / {MAX_JOB_DESCRIPTION_CHARS.toLocaleString()}
                </span>
              </div>

              <button type="submit" disabled={!file || submitting}>
                {submitting ? "Reviewing your resume…" : "Get my resume score"} <span aria-hidden="true">→</span>
              </button>
              {!file && <p className="button-hint">Choose a PDF or TXT resume to get started.</p>}
              {error && <p className="form-error" role="alert">{error}</p>}
            </form>

            <section className="sheet report" aria-live="polite" aria-busy={submitting}>
              <div className="report-heading">
                <span className="form-step">02</span>
                <div><h2>Your personalized review</h2><p>Score, strengths, and suggested improvements.</p></div>
              </div>
              {result ? (
                <Report evaluation={result} />
              ) : (
                <div className="empty-state">
                  <div className="empty-illustration" aria-hidden="true">
                    <span className="empty-paper"><i /><i /><i /><b /></span>
                    <span className="empty-check">✦</span>
                  </div>
                  <p className="empty-title">{submitting ? "Taking a closer look…" : "Your review will appear here"}</p>
                  <p className="empty">
                    {submitting
                      ? "We’re reading your resume and putting together useful feedback."
                      : "Upload your resume to see your score, what’s working, and what to improve."}
                  </p>
                </div>
              )}
            </section>
          </div>
        </main>

        <footer className="app-footer">
          <span>Resume score</span>
          <span>Actionable feedback</span>
          <span>Optional job matching</span>
        </footer>
      </div>
    </div>
  );
}

function StatusNotice({ status, onRetry }) {
  if (status.state === "ready") return null;
  if (status.state === "checking") return <p className="notice">Connecting to the API…</p>;
  return (
    <div className="notice is-warning" role="alert">
      <p>{serviceMessage(status)}</p>
      <button type="button" className="link-button" onClick={onRetry}>
        Check again
      </button>
    </div>
  );
}

function ScoreScale({ score }) {
  const band = BANDS.find((item) => score >= item.from && score < item.to);
  return (
    <div className="score">
      <p className="score-value">
        <span className="score-number">{score}</span>
        <span className="score-band">{band.label}</span>
      </p>
      <div
        className="scale"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        aria-valuetext={`${score} out of 100, ${band.label.toLowerCase()}`}
      >
        <div className="scale-ruler" />
        <div className="scale-marker" style={{ "--score": score }} />
        <ol className="scale-bands" aria-hidden="true">
          {BANDS.map((item) => (
            <li
              key={item.label}
              style={{ flexGrow: Math.min(item.to, 100) - item.from }}
              className={item === band ? "is-current" : ""}
            >
              {item.label}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Report({ evaluation }) {
  const { overall_score, summary, strengths, weaknesses, suggestions, job_match } = evaluation;
  return (
    <article>
      <h3 className="visually-hidden">Your resume review</h3>
      <ScoreScale score={overall_score} />
      <p className="summary">{summary}</p>

      {job_match && (
        <section className="block match">
          <h3>Fit with this job: <span className="match-score">{job_match.match_score}%</span></h3>
          <p>{job_match.recommendation}</p>
          <div className="skills">
            <div>
              <h4>In your resume</h4>
              <SkillList items={job_match.matching_skills} empty="None of the listed requirements yet." />
            </div>
            <div>
              <h4>Missing from your resume</h4>
              <SkillList items={job_match.missing_skills} empty="Nothing important is missing." missing />
            </div>
          </div>
        </section>
      )}

      <section className="block">
        <h3>What’s working</h3>
        <ul className="points is-good">{strengths.map((strength) => <li key={strength}>{strength}</li>)}</ul>
      </section>

      <section className="block">
        <h3>What’s holding it back</h3>
        <ul className="points is-bad">{weaknesses.map((weakness) => <li key={weakness}>{weakness}</li>)}</ul>
      </section>

      <section className="block">
        <h3>What to fix first</h3>
        <ol className="fixes">{suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}</ol>
      </section>
    </article>
  );
}

function SkillList({ items, empty, missing = false }) {
  if (!items.length) return <p className="muted">{empty}</p>;
  return (
    <ul className={`skill-list${missing ? " is-missing" : ""}`}>
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}
