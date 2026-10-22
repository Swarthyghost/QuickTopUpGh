"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import heroImg from "@/public/assets/hero.jpg";
import { Icon, type IconName } from "./Icons";

type Slide = {
  key: string;
  icon: IconName;
  title: ReactNode;
  text: string;
  cta: string;
  href: string;
};

const SLIDES: Slide[] = [
  {
    key: "data",
    icon: "signal",
    title: <>Pocket-Friendly <span>Data</span></>,
    text: "Quick data delivery at unbeatable price.",
    cta: "Buy Data",
    href: "/buy#data",
  },
  {
    key: "airtime",
    icon: "phone",
    title: <>Instant <span>Airtime</span></>,
    text: "Top up MTN, AirtelTigo and Telecel in seconds.",
    cta: "Buy Airtime",
    href: "/buy#airtime",
  },
  {
    key: "utilities",
    icon: "tv",
    title: <>Pay <span>Utilities</span></>,
    text: "DStv, GOtv and StarTimes subscriptions. Coming soon.",
    cta: "View Utilities",
    href: "/utilities",
  },
  {
    key: "results",
    icon: "cap",
    title: <>Result <span>Checkers</span></>,
    text: "WAEC, BECE and WASSCE vouchers. Coming soon.",
    cta: "View Results",
    href: "/results",
  },
  {
    key: "gift-cards",
    icon: "gift",
    title: <>Gift <span>Cards</span></>,
    text: "Amazon, iTunes, PlayStation and Steam (USA). Coming soon.",
    cta: "View Gift Cards",
    href: "/gift-cards",
  },
];

const INTERVAL = 5000;

// Auto-playing, swipeable hero. Native scroll-snap handles swiping.
export function HeroSlider() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }, []);

  // Keep the dots in sync with manual swipes.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => setActive(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => goTo((active + 1) % SLIDES.length), INTERVAL);
    return () => clearInterval(id);
  }, [active, paused, goTo]);

  return (
    <section
      className="slider"
      aria-roledescription="carousel"
      aria-label="Services"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* One shared photo behind every slide; only the text changes. */}
      <div className="slider__bg" aria-hidden="true">
        <Image src={heroImg} alt="" fill placeholder="blur" priority sizes="(max-width: 760px) 100vw, 1160px" />
      </div>

      <div className="slider__track" ref={track}>
        {SLIDES.map((s, i) => (
          <div
            key={s.key}
            className={`slide slide--${s.key}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}`}
            aria-hidden={i !== active}
          >
            <div className="slide__body">
              <span className="slide__icon"><Icon name={s.icon} size={22} /></span>
              <h2 className="slide__title">{s.title}</h2>
              <p className="slide__text">{s.text}</p>
              <Link href={s.href} className="btn btn--primary" tabIndex={i === active ? 0 : -1}>
                {s.cta} <Icon name="arrow" size={18} />
              </Link>
            </div>
          </div>
        ))}
      </div>

      <div className="slider__dots">
        {SLIDES.map((s, i) => (
          <button
            key={s.key}
            type="button"
            className={`slider__dot${i === active ? " is-active" : ""}`}
            aria-label={`Show slide ${i + 1}`}
            aria-current={i === active}
            onClick={() => goTo(i)}
          />
        ))}
      </div>
    </section>
  );
}
