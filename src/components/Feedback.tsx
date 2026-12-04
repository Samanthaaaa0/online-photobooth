import { useEffect, useRef, useState, type FormEvent } from "react";
import "./Feedback.css";

/**
 * Feedback form (anonymous by default).
 *
 * It posts JSON to the address in VITE_FEEDBACK_URL (Formspree, Web3Forms, Basin ... any
 * "form backend" that accepts a JSON POST). If that variable is not set the whole feature
 * hides itself, so the site never shows a button that does nothing.
 *
 *   VITE_FEEDBACK_URL   the form endpoint
 *   VITE_FEEDBACK_KEY   (optional) access key, needed by Web3Forms
 */

const ENDPOINT = import.meta.env.VITE_FEEDBACK_URL as string | undefined;
const KEY = import.meta.env.VITE_FEEDBACK_KEY as string | undefined;

/** true when the feedback form is set up (VITE_FEEDBACK_URL exists) */
export const feedbackEnabled = !!ENDPOINT;

const LIKED = ["Camera", "Layouts", "Filters", "Frames", "Stickers", "Text", "CAM LAB", "The look"];
const ASKED_KEY = "photobooth-feedback-asked";

type Status = "idle" | "sending" | "sent" | "error";

const safeGet = (k: string) => {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
};
const safeSet = (k: string, v: string) => {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* private mode etc: the prompt may simply show again */
  }
};

export default function Feedback({ showLauncher }: { showLauncher: boolean }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [liked, setLiked] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState(""); // honeypot: real people never fill this in
  const [status, setStatus] = useState<Status>("idle");
  const dialogRef = useRef<HTMLDivElement>(null);

  // after someone saves their strip, ask once (and only once ever)
  useEffect(() => {
    if (!ENDPOINT) return;
    let timer = 0;
    const onSaved = () => {
      if (safeGet(ASKED_KEY)) return;
      safeSet(ASKED_KEY, "1");
      timer = window.setTimeout(() => setOpen(true), 1800);
    };
    window.addEventListener("photobooth:saved", onSaved);
    return () => {
      window.removeEventListener("photobooth:saved", onSaved);
      window.clearTimeout(timer);
    };
  }, []);

  // other screens (the Home desktop icon) can open the form with this event
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("photobooth:open-feedback", onOpen);
    return () => window.removeEventListener("photobooth:open-feedback", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!ENDPOINT) return null;

  const close = () => {
    setOpen(false);
    if (status === "sent") {
      // ready for a fresh form next time
      setRating(0);
      setLiked([]);
      setMessage("");
      setEmail("");
      setStatus("idle");
    }
  };

  const canSend = (rating > 0 || message.trim().length > 0) && status !== "sending";

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSend || trap) return; // a filled honeypot = a bot: pretend nothing happened
    setStatus("sending");
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          ...(KEY ? { access_key: KEY } : {}),
          subject: "Photobooth feedback",
          rating,
          liked: liked.join(", "),
          message: message.trim(),
          email: email.trim(),
          screen: `${window.innerWidth}x${window.innerHeight}`,
          browser: navigator.userAgent,
        }),
      });
      setStatus(res.ok ? "sent" : "error");
    } catch {
      setStatus("error");
    }
  };

  return (
    <>
      {showLauncher && !open && (
        <button className="fb-launcher" onClick={() => setOpen(true)}>
          ♡ FEEDBACK
        </button>
      )}

      {open && (
        <div className="fb-backdrop" onPointerDown={close}>
          <div
            className="fb-window"
            role="dialog"
            aria-modal="true"
            aria-label="Send feedback"
            tabIndex={-1}
            ref={dialogRef}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="fb-titlebar">
              <span>✦ FEEDBACK.EXE</span>
              <button className="fb-x" aria-label="Close" onClick={close}>
                ✕
              </button>
            </div>

            {status === "sent" ? (
              <div className="fb-body fb-thanks">
                <div className="fb-thanks-big">THANK YOU ♡</div>
                <p>Your feedback was sent. It really helps.</p>
                <button className="fb-send" onClick={close}>
                  CLOSE
                </button>
              </div>
            ) : (
              <form className="fb-body" onSubmit={send}>
                <p className="fb-lead">How was your photobooth? It takes 20 seconds and is anonymous.</p>

                <div className="fb-label">RATING</div>
                <div className="fb-hearts" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      type="button"
                      key={n}
                      role="radio"
                      aria-checked={rating === n}
                      aria-label={`${n} out of 5`}
                      className={`fb-heart ${n <= rating ? "on" : ""}`}
                      onClick={() => setRating(n)}
                    >
                      ♥
                    </button>
                  ))}
                </div>

                <div className="fb-label">WHAT DID YOU LIKE?</div>
                <div className="fb-chips">
                  {LIKED.map((l) => (
                    <button
                      type="button"
                      key={l}
                      aria-pressed={liked.includes(l)}
                      className={`fb-chip ${liked.includes(l) ? "on" : ""}`}
                      onClick={() =>
                        setLiked((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]))
                      }
                    >
                      {l}
                    </button>
                  ))}
                </div>

                <label className="fb-label" htmlFor="fb-msg">
                  ANYTHING BROKEN OR MISSING?
                </label>
                <textarea
                  id="fb-msg"
                  className="fb-text"
                  rows={3}
                  maxLength={800}
                  placeholder="Tell me what to fix or add..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />

                <label className="fb-label" htmlFor="fb-email">
                  EMAIL (OPTIONAL, ONLY IF YOU WANT A REPLY)
                </label>
                <input
                  id="fb-email"
                  className="fb-input"
                  type="email"
                  maxLength={120}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                {/* honeypot, hidden from people */}
                <input
                  className="fb-trap"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={trap}
                  onChange={(e) => setTrap(e.target.value)}
                />

                {status === "error" && (
                  <div className="fb-error">Could not send. Check your connection and try again.</div>
                )}

                <button className="fb-send" type="submit" disabled={!canSend}>
                  {status === "sending" ? "SENDING..." : "SEND ▶"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
