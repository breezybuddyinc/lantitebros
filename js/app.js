/** Main SPA router for lantitebros LANTITE Practice Simulator. */
import { renderAbout } from "./views/about.js";
import { renderDashboard } from "./views/dashboard.js";
import { renderExam } from "./views/exam.js";
import { renderHistory } from "./views/history.js";
import { renderManage } from "./views/manage.js";
import { renderNaplanDashboard } from "./views/naplan_dashboard.js";
import { renderNaplanSetup } from "./views/naplan_setup.js";
import { renderResources } from "./views/resources.js";
import { renderResults } from "./views/results.js";
import { renderReview } from "./views/review.js";
import { renderSetup } from "./views/setup.js";

const appEl = document.getElementById("app");
const headerEl = document.getElementById("site-header");
const footerEl = document.getElementById("site-footer");

let activeCleanup = null;

function navigate(hash) {
  if (window.location.hash === hash) {
    handleRoute();
  } else {
    window.location.hash = hash;
  }
}

function updateActiveNav(routeKey) {
  document.querySelectorAll(".site-nav a[data-nav]").forEach((a) => {
    a.classList.toggle("active", a.dataset.nav === routeKey);
  });
}

async function handleRoute() {
  if (typeof activeCleanup === "function") {
    activeCleanup();
    activeCleanup = null;
  }

  const rawHash = window.location.hash || "#/";
  const path = rawHash.replace(/^#/, "") || "/";
  const parts = path.split("/").filter(Boolean);

  const isExam = parts[0] === "exam" && parts[1];
  headerEl.style.display = isExam ? "none" : "";
  footerEl.style.display = isExam ? "none" : "";

  if (parts.length === 0) {
    updateActiveNav("home");
    await renderDashboard(appEl);
  } else if (parts[0] === "setup" && (parts[1] === "literacy" || parts[1] === "numeracy")) {
    updateActiveNav(parts[1]);
    await renderSetup(appEl, parts[1], navigate);
  } else if (parts[0] === "naplan" && parts[1] === "setup" && parts[2]) {
    updateActiveNav("naplan");
    await renderNaplanSetup(appEl, parts[2], navigate);
  } else if (parts[0] === "naplan") {
    updateActiveNav("naplan");
    await renderNaplanDashboard(appEl);
  } else if (parts[0] === "exam" && parts[1]) {
    updateActiveNav("");
    activeCleanup = await renderExam(appEl, decodeURIComponent(parts[1]), navigate);
  } else if (parts[0] === "results" && parts[1]) {
    updateActiveNav("results");
    await renderResults(appEl, decodeURIComponent(parts[1]));
  } else if (parts[0] === "results") {
    updateActiveNav("results");
    await renderHistory(appEl);
  } else if (parts[0] === "review" && parts[1]) {
    updateActiveNav("results");
    await renderReview(appEl, decodeURIComponent(parts[1]));
  } else if (parts[0] === "about") {
    updateActiveNav("about");
    renderAbout(appEl);
  } else if (parts[0] === "manage") {
    updateActiveNav("manage");
    await renderManage(appEl);
  } else if (parts[0] === "resources") {
    updateActiveNav("resources");
    renderResources(appEl);
  } else {
    updateActiveNav("home");
    await renderDashboard(appEl);
  }

  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", handleRoute);
window.addEventListener("DOMContentLoaded", handleRoute);
