import type { Metadata } from "next";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: { absolute: "LMF · Leon Maestro de Fitness · Coming soon" },
  description: "LMF, Leon Maestro de Fitness, is a strength gym in Bengaluru. Our new website is coming soon.",
  alternates: { canonical: "/" },
};

export default function ComingSoon() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <img
          className={styles.logo}
          src="/brand/logos/lmf-primary-logo-for-dark.svg"
          width="886"
          height="845"
          alt="LMF, Leon Maestro de Fitness"
        />
        <h1>
          Forge<br />your<br />strength<i>.</i>
        </h1>
        <div className={styles.under}>
          <p>
            <strong>Our new website is coming soon.</strong>
            Strength gym in Bengaluru. Online coaching anywhere.
          </p>
          <a className={styles.pill} href="tel:+919886781967">Call 98867 81967</a>
        </div>
      </main>
      <footer className={styles.footer}>Leon Maestro de Fitness, Bengaluru</footer>
    </div>
  );
}
