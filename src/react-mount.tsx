import * as React from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { HandShowcaseSection } from "@/components/HeroToHandDonut";

const siteHeader = document.querySelector<HTMLElement>(".site-header");
const heroStage = document.getElementById("hero-stage");
function updateHeaderTheme() {
  if (!siteHeader || !heroStage) return;
  const threshold = heroStage.offsetTop + heroStage.offsetHeight - 64;
  siteHeader.classList.toggle("is-on-light", window.scrollY >= threshold);
}
window.addEventListener("scroll", updateHeaderTheme, { passive: true });
updateHeaderTheme();

const handRoot = document.getElementById("hand-showcase-root");
if (handRoot) {
  createRoot(handRoot).render(
    <React.StrictMode>
      <HandShowcaseSection />
    </React.StrictMode>,
  );
}
