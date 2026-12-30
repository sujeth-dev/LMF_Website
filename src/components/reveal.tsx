"use client";
import { useEffect } from "react";

/** Fades the matching parts up once, as they first come into view. Without JavaScript, or with
 *  reduced motion, everything is simply there. It never touches classes, so React can re-render freely. */
export function Reveal({ parts }: { parts: string }) {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const waiting = new Map<Element, Animation>();
    const show = (el: Element) => {
      waiting.get(el)?.play();
      waiting.delete(el);
      watch.unobserve(el);
    };
    const watch = new IntersectionObserver((seen) => {
      for (const s of seen) if (s.isIntersecting) show(s.target);
      // The huge top margin counts everything above the screen as seen, so a jump down leaves nothing hidden.
    }, { rootMargin: "1000000px 0px -6% 0px" });

    for (const el of document.querySelectorAll(parts)) {
      if (el.getBoundingClientRect().top < innerHeight) continue;
      const place = el.parentElement ? [...el.parentElement.children].filter((c) => c.matches(parts)).indexOf(el) : 0;
      const move = el.animate(
        [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }],
        { duration: 550, delay: Math.min(place, 3) * 70, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" },
      );
      move.pause();
      waiting.set(el, move);
      watch.observe(el);
    }
    const showAll = () => [...waiting.keys()].forEach(show);
    const finishAll = () => { for (const move of waiting.values()) move.cancel(); waiting.clear(); };
    addEventListener("beforeprint", finishAll);
    return () => { removeEventListener("beforeprint", finishAll); showAll(); watch.disconnect(); };
  }, [parts]);
  return null;
}
