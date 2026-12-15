"use client";

import { useEffect, useState } from "react";
import CallboxLogo from "./CallboxLogo";

const HOLD_MS = 2500; // logo animation plays, then holds briefly
const FADE_MS = 600; // dissolve into the app

// Brand intro shown once per browser tab session. It is part of the server-rendered HTML, so it
// covers the screen from the first paint and the app never flashes underneath. Click or any key skips.
export default function IntroSplash() {
  const [phase, setPhase] = useState("play"); // play -> leave -> off

  useEffect(() => {
    if (document.documentElement.classList.contains("cb-skip-intro")) {
      const t = setTimeout(() => setPhase("off"), 0);
      return () => clearTimeout(t);
    }
    const toLeave = setTimeout(() => setPhase("leave"), HOLD_MS);
    const toOff = setTimeout(() => setPhase("off"), HOLD_MS + FADE_MS);
    const skip = () => {
      clearTimeout(toLeave);
      clearTimeout(toOff);
      setPhase("leave");
      setTimeout(() => setPhase("off"), FADE_MS);
    };
    window.addEventListener("keydown", skip, { once: true });
    window.addEventListener("pointerdown", skip, { once: true });
    return () => {
      clearTimeout(toLeave);
      clearTimeout(toOff);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    };
  }, []);

  if (phase === "off") return null;

  return (
    <div
      className={"cb-intro" + (phase === "leave" ? " cb-intro-leave" : "")}
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, zIndex: 100000, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", background: "radial-gradient(ellipse at 50% 42%, #1a1c2e 0%, #0b0c10 62%)", color: "#e6e7ec", cursor: "pointer" }}
    >
      <style>{`
        .cb-l{opacity:0;transform:translateY(26px);transform-box:fill-box;transform-origin:50% 100%;animation:cbRise .7s cubic-bezier(.2,.85,.25,1) forwards}
        .cb-chev{opacity:0;transform:translateY(-70px) scale(.5);transform-box:fill-box;transform-origin:50% 50%;animation:cbDrop .85s cubic-bezier(.3,1.4,.4,1) 1s forwards;filter:drop-shadow(0 0 0 rgba(255,203,12,0))}
        @keyframes cbRise{to{opacity:1;transform:none}}
        @keyframes cbDrop{0%{opacity:0;transform:translateY(-70px) scale(.5)}55%{opacity:1}100%{opacity:1;transform:none;filter:drop-shadow(0 0 14px rgba(255,203,12,.55))}}
        .cb-sweep{position:absolute;left:0;top:0;bottom:0;width:38%;background:linear-gradient(90deg,transparent,rgba(255,203,12,.9),transparent);transform:translateX(-120%);animation:cbSweep 1s ease-in-out 1.3s forwards}
        @keyframes cbSweep{to{transform:translateX(330%)}}
        .cb-tag{opacity:0;letter-spacing:.9em;animation:cbTag .9s cubic-bezier(.2,.8,.2,1) 1.55s forwards}
        @keyframes cbTag{to{opacity:.85;letter-spacing:.42em}}
        .cb-glow{position:absolute;width:520px;height:520px;border-radius:50%;background:radial-gradient(circle,rgba(122,128,255,.22),transparent 65%);opacity:0;animation:cbGlow 1.6s ease-out .2s forwards}
        @keyframes cbGlow{to{opacity:1}}
        .cb-intro{opacity:1;transition:opacity .6s ease,transform .6s ease}
        .cb-intro-leave{opacity:0;transform:scale(1.04);pointer-events:none}
        .cb-skip-intro .cb-intro{display:none!important}
        @media (prefers-reduced-motion:reduce){.cb-l,.cb-chev,.cb-tag,.cb-glow,.cb-sweep{animation:none!important;opacity:1;transform:none}}
      `}</style>
      <div className="cb-glow" />
      <div style={{ position: "relative", zIndex: 1 }}>
        <CallboxLogo ink="#f2f3f8" height={96} title="Callbox" animated />
        <div style={{ position: "relative", height: 3, marginTop: 14, overflow: "hidden", borderRadius: 2, background: "rgba(255,255,255,.06)" }}>
          <div className="cb-sweep" />
        </div>
      </div>
      <div className="cb-tag" style={{ position: "relative", zIndex: 1, marginTop: 22, fontSize: 13, fontWeight: 600, color: "#9ea4ff", textTransform: "uppercase", whiteSpace: "nowrap" }}>
        Idea Lab
      </div>
    </div>
  );
}
