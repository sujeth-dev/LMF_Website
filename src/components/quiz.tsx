"use client";
import Link from "next/link";
import { useState } from "react";
import { onlinePrograms } from "@/content/programs";

const questions = [
  { q: "What is your main goal?", options: onlinePrograms.map((p) => p.goal) },
  { q: "How long have you trained?", options: ["New to training", "Under a year", "1 to 3 years", "Over 3 years"] },
  { q: "Where will you train?", options: ["At home", "At a gym", "Both"] },
  { q: "How many days a week?", options: ["2 to 3", "3 to 4", "5 or more"] },
];

/** Four questions; the goal picks the program. Answers stay in the browser. */
export function Quiz() {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(questions.map(() => null));
  const done = i >= questions.length;
  const program = onlinePrograms[answers[0] ?? 0];
  const progress = done ? 100 : Math.round((i / questions.length) * 100);
  return (
    <div className="quiz card">
      <div className="qtop">
        <span>{done ? "Done" : `Question ${i + 1} of ${questions.length}`}</span>
        <span>{progress}%</span>
      </div>
      <div className="qbar" aria-hidden="true"><i style={{ width: `${Math.max(8, progress)}%` }} /></div>
      <h3 aria-live="polite">{done ? `We suggest ${program.name}.` : questions[i].q}</h3>
      {done ? (
        <p style={{ color: "#C9CDD2" }}>{program.summary} Talk to a coach to confirm it is right for you.</p>
      ) : (
        <div className="seg" role="group" aria-label={questions[i].q}>
          {questions[i].options.map((o, k) => (
            <button key={o} type="button" aria-pressed={answers[i] === k} onClick={() => setAnswers(answers.with(i, k))}>{o}</button>
          ))}
        </div>
      )}
      <div className="qnav">
        <button className="pill sm" type="button" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
        {done ? (
          <>
            <Link className="pill sm" href={`/programs?program=${program.slug}#online`}>See prices</Link>
            <Link className="pill sm red" href={`/online-coaching?program=${program.slug}#coach`}>Talk to a coach</Link>
          </>
        ) : (
          // aria-disabled keeps the keyboard focus on the button from one question to the next.
          <button className="pill sm red" type="button" aria-disabled={answers[i] === null} onClick={() => { if (answers[i] !== null) setI(i + 1); }}>Next</button>
        )}
      </div>
    </div>
  );
}
