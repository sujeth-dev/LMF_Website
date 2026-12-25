"use client";

export default function SiteError({ retry }: { retry: () => void }) {
  return (
    <header className="phero">
      <div className="wrap">
        <h1>Missed<br />rep<i>.</i></h1>
        <p className="lead">Something went wrong on our side.</p>
        <div className="ctas">
          <button className="pill red" type="button" onClick={retry}>Try again</button>
          <a className="pill" href="tel:+919886781967">Call 98867 81967</a>
        </div>
      </div>
    </header>
  );
}
