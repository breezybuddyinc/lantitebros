/**
 * Live Google Drive Resources Browser for lantitebros.
 *
 * Uses Google Drive's official public embedded folder view so any files added,
 * renamed, removed, or organised into subfolders in the linked Drive folder
 * appear automatically without redeploying the website and without exposing any
 * private API credentials.
 */

const DRIVE_FOLDER_ID = "1vNlIpFCRw5yRmi5E7aGX-TTP8axM00Hg";
const DRIVE_SHARE_URL = `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}?usp=sharing`;

export function renderResources(container) {
  let viewMode = "list"; // 'list' | 'grid'
  let sidebarOpen = false;
  let refreshNonce = Date.now();

  function getEmbedUrl() {
    // Official Google Drive public folder embed (automatically live, supports subfolders & PDF preview)
    return `https://drive.google.com/embeddedfolderview?id=${DRIVE_FOLDER_ID}&_r=${refreshNonce}#${viewMode}`;
  }

  function render() {
    container.innerHTML = `
      <div class="page-wrap">
        <div class="resources-header-row">
          <div>
            <h1>Resources</h1>
            <p class="page-subtitle" style="margin-bottom:0;">
              Browse, preview, and download official LANTITE past papers, worked solutions, and study guides directly from Google Drive.
            </p>
          </div>
          <div class="resources-header-actions">
            <button type="button" class="btn btn-secondary btn-sm resources-mobile-toggle" id="res-sidebar-toggle" aria-expanded="${sidebarOpen ? "true" : "false"}">
              ${sidebarOpen ? "Hide Folders" : "Show Folders"}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="res-refresh-btn">Refresh</button>
            <a href="${DRIVE_SHARE_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
              Open in Google Drive
            </a>
          </div>
        </div>

        <div class="resources-shell">
          <aside class="resources-sidebar ${sidebarOpen ? "open" : ""}" aria-label="Resource folders">
            <div class="resources-sidebar-title">Folders</div>
            <ul class="resources-folder-list">
              <li>
                <button type="button" class="resources-folder-btn active" id="res-root-btn">
                  All Resources (Google Drive)
                </button>
              </li>
            </ul>

            <div class="resources-sidebar-title" style="margin-top:18px;">View Layout</div>
            <div class="resources-view-toggle" role="group" aria-label="Resource layout">
              <button type="button" class="btn btn-sm ${viewMode === "list" ? "btn-navy" : "btn-secondary"}" data-res-view="list">List</button>
              <button type="button" class="btn btn-sm ${viewMode === "grid" ? "btn-navy" : "btn-secondary"}" data-res-view="grid">Grid</button>
            </div>

            <div class="resources-sidebar-note">
              <strong>Live folder sync</strong>
              <p>This browser reads directly from the shared Google Drive folder. New files, renamed documents, and subfolders appear automatically.</p>
              <p style="margin-bottom:0;">Click any subfolder to browse inside it, or click any PDF to preview and download it in Google Drive.</p>
            </div>
          </aside>

          <section class="resources-main" aria-label="Google Drive files">
            <div class="resources-toolbar">
              <span class="resources-crumb"><strong>All Resources</strong> &middot; Live Google Drive Folder</span>
              <a href="${DRIVE_SHARE_URL}" target="_blank" rel="noopener noreferrer" class="resources-ext-link">
                Open full folder in new tab &rarr;
              </a>
            </div>
            <div class="resources-frame-wrap">
              <iframe
                id="gdrive-embed-frame"
                src="${getEmbedUrl()}"
                title="LANTITE Resources Google Drive Folder"
                class="resources-iframe"
                loading="lazy"
                referrerpolicy="no-referrer-when-downgrade"
              ></iframe>
            </div>
            <div class="resources-fallback-bar">
              Having trouble viewing the embedded folder on this device?
              <a href="${DRIVE_SHARE_URL}" target="_blank" rel="noopener noreferrer">Open directly in Google Drive</a>.
            </div>
          </section>
        </div>
      </div>
    `;

    container.querySelector("#res-sidebar-toggle").addEventListener("click", () => {
      sidebarOpen = !sidebarOpen;
      render();
    });

    container.querySelector("#res-refresh-btn").addEventListener("click", () => {
      refreshNonce = Date.now();
      render();
    });

    container.querySelector("#res-root-btn").addEventListener("click", () => {
      refreshNonce = Date.now();
      sidebarOpen = false;
      render();
    });

    container.querySelectorAll("[data-res-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        viewMode = btn.dataset.resView;
        render();
      });
    });
  }

  render();
}
