/**
 * Live Google Drive Resources Browser for lantitebros.
 * Organised into LANTITE Resources and NAPLAN Resources, both synced live from
 * their public Google Drive folders with zero hardcoded file lists.
 */

const RESOURCE_FOLDERS = [
  {
    key: "lantite",
    label: "LANTITE Resources",
    desc: "Official ACER LANTITE past papers, worked solutions, calculator guide, and 2024 Assessment Framework.",
    folderId: "1vNlIpFCRw5yRmi5E7aGX-TTP8axM00Hg",
  },
  {
    key: "naplan",
    label: "NAPLAN Resources",
    desc: "Official ACARA Year 9 NAPLAN (2014–2016) Numeracy, Reading, Reading Magazines, Language Conventions, and Answer Sheets.",
    folderId: "1YVoiYy6BDu2d7Mci2YPLDajFbW3-oT2s",
  },
];

export function renderResources(container) {
  let activeKey = "lantite";
  let viewMode = "list";
  let sidebarOpen = false;
  let refreshNonce = Date.now();

  function getActiveFolder() {
    return RESOURCE_FOLDERS.find((f) => f.key === activeKey) || RESOURCE_FOLDERS[0];
  }

  function render() {
    const folder = getActiveFolder();
    const shareUrl = `https://drive.google.com/drive/folders/${folder.folderId}?usp=sharing`;
    const embedUrl = `https://drive.google.com/embeddedfolderview?id=${folder.folderId}&_r=${refreshNonce}#${viewMode}`;

    container.innerHTML = `
      <div class="page-wrap">
        <div class="resources-header-row">
          <div>
            <h1>Resources</h1>
            <p class="page-subtitle" style="margin-bottom:0;">
              Browse, preview, and download official LANTITE and Year 9 NAPLAN study materials directly from Google Drive.
            </p>
          </div>
          <div class="resources-header-actions">
            <button type="button" class="btn btn-secondary btn-sm resources-mobile-toggle" id="res-sidebar-toggle" aria-expanded="${sidebarOpen ? "true" : "false"}">
              ${sidebarOpen ? "Hide Folders" : "Show Folders"}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="res-refresh-btn">Refresh</button>
            <a href="${shareUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
              Open in Google Drive
            </a>
          </div>
        </div>

        <div class="resources-shell">
          <aside class="resources-sidebar ${sidebarOpen ? "open" : ""}" aria-label="Resource folders">
            <div class="resources-sidebar-title">Resource Folders</div>
            <ul class="resources-folder-list">
              ${RESOURCE_FOLDERS.map(
                (f) => `
                  <li style="margin-bottom:6px;">
                    <button type="button" class="resources-folder-btn ${activeKey === f.key ? "active" : ""}" data-folder-key="${f.key}">
                      ${f.label}
                    </button>
                  </li>
                `
              ).join("")}
            </ul>

            <div class="resources-sidebar-title" style="margin-top:18px;">View Layout</div>
            <div class="resources-view-toggle" role="group" aria-label="Resource layout">
              <button type="button" class="btn btn-sm ${viewMode === "list" ? "btn-navy" : "btn-secondary"}" data-res-view="list">List</button>
              <button type="button" class="btn btn-sm ${viewMode === "grid" ? "btn-navy" : "btn-secondary"}" data-res-view="grid">Grid</button>
            </div>

            <div class="resources-sidebar-note">
              <strong>Live folder sync</strong>
              <p>${folder.desc}</p>
              <p style="margin-bottom:0;">New files, renamed documents, and subfolders added in Google Drive appear automatically.</p>
            </div>
          </aside>

          <section class="resources-main" aria-label="Google Drive files">
            <div class="resources-toolbar">
              <span class="resources-crumb"><strong>${folder.label}</strong> &middot; Live Google Drive Folder</span>
              <a href="${shareUrl}" target="_blank" rel="noopener noreferrer" class="resources-ext-link">
                Open full folder in new tab &rarr;
              </a>
            </div>
            <div class="resources-frame-wrap">
              <iframe
                id="gdrive-embed-frame"
                src="${embedUrl}"
                title="${folder.label} Google Drive Folder"
                class="resources-iframe"
                loading="lazy"
                referrerpolicy="no-referrer-when-downgrade"
              ></iframe>
            </div>
            <div class="resources-fallback-bar">
              Having trouble viewing the embedded folder on this device?
              <a href="${shareUrl}" target="_blank" rel="noopener noreferrer">Open ${folder.label} directly in Google Drive</a>.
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

    container.querySelectorAll("[data-folder-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeKey = btn.dataset.folderKey;
        refreshNonce = Date.now();
        sidebarOpen = false;
        render();
      });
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
