/** Shown while Gemini reads the photo (5–15 s). */
export function Reading({ preview }: { preview: string }) {
  return (
    <main className="page">
      <div className="title-block" style={{ paddingTop: 12 }}>
        <h1>Reading your receipt…</h1>
        <p className="muted">Usually 5–15 seconds. Keep this page open.</p>
      </div>
      <div className="reading">
        <div className="reading-photo">
          <img src={preview} alt="Your receipt" />
          <div className="scanline" />
        </div>
        <div className="card" aria-hidden="true">
          {[70, 52, 80, 44, 62].map((w, i) => (
            <div className="skeleton" key={i} style={{ animationDelay: `${i * 0.1}s` }}>
              <span style={{ width: `${w}%` }} />
              <span style={{ width: 56 }} />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
