import { useEffect, useState } from "react";
import "./Home.css";
import { feedbackEnabled } from "../components/Feedback";

type Props = {
  onTakePhotos: () => void;
  onDesignFrames: () => void;
  onGallery: () => void;
  canInstall: boolean;
  onInstall: () => void;
};

function useClock() {
  const [t, setT] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setT(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);
  return t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function Home({ onTakePhotos, onDesignFrames, onGallery, canInstall, onInstall }: Props) {
  const clock = useClock();

  return (
    <div className="home">
      <nav className="home-icons" aria-label="shortcuts">
        <button className="home-icon" onClick={onGallery}>
          <span className="home-icon-art">▣</span>
          <span>MY STRIPS</span>
        </button>
        {canInstall && (
          <button className="home-icon" onClick={onInstall}>
            <span className="home-icon-art">⇩</span>
            <span>INSTALL APP</span>
          </button>
        )}
        {feedbackEnabled && (
          <button className="home-icon" onClick={() => window.dispatchEvent(new Event("photobooth:open-feedback"))}>
            <span className="home-icon-art">✉</span>
            <span>FEEDBACK</span>
          </button>
        )}
      </nav>

      <main className="home-window">
        <div className="home-titlebar">
          <span>PHOTOBOOTH.EXE</span>
          <span className="home-tb-btns" aria-hidden="true">
            <i>_</i>
            <i>□</i>
            <i>×</i>
          </span>
        </div>

        <div className="home-menubar" aria-hidden="true">
          <span>File</span>
          <span>Edit</span>
          <span>View</span>
          <span>Help</span>
        </div>

        <div className="home-body">
          <h1 className="home-title">SELECT A PROGRAM</h1>
          <p className="home-sub">choose one to continue</p>

          <div className="home-choices">
            <button className="home-card" onClick={onTakePhotos}>
              <span className="home-card-num">01</span>
              <span className="home-card-title">TAKE PHOTOS</span>
              <span className="home-card-desc">Camera, 4 or 6 photo strips, filters, frames, stickers.</span>
              <span className="home-card-go">OPEN</span>
            </button>

            <button className="home-card" onClick={onDesignFrames}>
              <span className="home-card-num">02</span>
              <span className="home-card-title">DESIGN FRAMES</span>
              <span className="home-card-desc">Build your own strip frame: patterns, colours, stickers, text.</span>
              <span className="home-card-go">OPEN</span>
            </button>
          </div>
        </div>

        <div className="home-status">
          <span>2 programs</span>
          <span>no sign-up needed</span>
        </div>
      </main>

      <footer className="home-taskbar">
        <span className="home-start">START</span>
        <span className="home-task">PHOTOBOOTH.EXE</span>
        <span className="home-clock">{clock}</span>
      </footer>
    </div>
  );
}
