"use client";

import { useEffect, useState } from "react";

const CHANNEL_URL = "https://whatsapp.com/channel/0029VbDdomk0rGiJL73xuL0w";
const SEEN_KEY = "qtu:wa-channel-tip";
const SHOW_AFTER_MS = 1200;
const SHOW_FOR_MS = 4000;

// Floating green WhatsApp button linking to our channel. Once per visit a small
// "Join our channel" bubble pops out for 4 seconds, then tucks back into the icon.
export function WhatsAppChannel() {
  const [tip, setTip] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(SEEN_KEY)) return;
    const show = setTimeout(() => {
      sessionStorage.setItem(SEEN_KEY, "1");
      setTip(true);
    }, SHOW_AFTER_MS);
    const hide = setTimeout(() => setTip(false), SHOW_AFTER_MS + SHOW_FOR_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  return (
    <div className="wa-channel">
      <a
        href={CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`wa-channel__tip${tip ? " is-open" : ""}`}
        aria-hidden={!tip}
        tabIndex={tip ? 0 : -1}
      >
        <strong>Join our WhatsApp channel</strong>
        <span>for daily updates and coupons</span>
      </a>
      <a
        href={CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="wa-channel__btn"
        aria-label="Join our WhatsApp channel for daily updates and coupons"
      >
        <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" fill="currentColor">
          <path d="M16.04 3C8.86 3 3.03 8.82 3.03 16c0 2.29.6 4.53 1.74 6.5L3 29l6.68-1.75A12.96 12.96 0 0 0 16.04 29C23.2 29 29 23.18 29 16S23.2 3 16.04 3zm0 23.8c-1.95 0-3.86-.52-5.53-1.51l-.4-.24-3.96 1.04 1.06-3.86-.26-.4A10.77 10.77 0 0 1 5.2 16c0-5.97 4.86-10.83 10.84-10.83 5.97 0 10.8 4.86 10.8 10.83 0 5.98-4.84 10.8-10.8 10.8zm5.94-8.1c-.33-.16-1.93-.95-2.23-1.06-.3-.11-.52-.16-.74.16-.22.33-.85 1.06-1.04 1.28-.19.22-.38.25-.71.08-.33-.16-1.38-.51-2.63-1.62-.97-.87-1.63-1.94-1.82-2.27-.19-.33-.02-.5.14-.67.15-.15.33-.38.49-.57.16-.19.22-.33.33-.55.11-.22.05-.41-.03-.57-.08-.16-.74-1.78-1.01-2.44-.27-.64-.54-.55-.74-.56h-.63c-.22 0-.57.08-.87.41-.3.33-1.14 1.11-1.14 2.71s1.17 3.15 1.33 3.36c.16.22 2.3 3.5 5.56 4.91.78.34 1.39.54 1.86.69.78.25 1.49.21 2.05.13.63-.09 1.93-.79 2.2-1.55.27-.76.27-1.42.19-1.55-.08-.14-.3-.22-.63-.38z" />
        </svg>
      </a>
    </div>
  );
}
