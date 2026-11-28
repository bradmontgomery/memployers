/**
 * Tab 1B/1C: the skill-employer network graph and the skill x employer heatmap.
 */
import { DATA, STATE } from "../state.js";
import { byId } from "../dom.js";
import { escHtml } from "../format.js";
import { toggleNode } from "../logic.js";
import { renderSkillEmployerHeatmap, renderSkillEmployerNetwork } from "../charts.js";
import { openCompanyModal, openIntersectionModal, openSkillModal } from "./modals.js";

/** @typedef {import("../logic.js").NetworkNode} NetworkNode */

/** @param {NetworkNode} node */
function openNode(node) {
  if (node.type === "skill") openSkillModal(node.id);
  else openCompanyModal(node.id);
}

/**
 * Show "Showing connections for X" with deep-dive and clear buttons while a node is isolated.
 * @param {NetworkNode | null} node
 */
function renderSelectionBanner(node) {
  const banner = byId("network-selection-banner");
  if (!node) {
    banner.style.display = "none";
    return;
  }
  banner.style.display = "flex";
  const label = node.type === "skill" ? DATA.skills.find((s) => s.id === node.id)?.name : node.id;
  banner.innerHTML = `
      <div>
        Showing network connections for <b>${escHtml(label)}</b> (${node.type.toUpperCase()}).
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-sm btn-primary" id="banner-inspect-btn">Open Full Deep-Dive</button>
        <button class="btn btn-sm" id="banner-clear-btn">Clear Isolation</button>
      </div>
    `;
  byId("banner-clear-btn").onclick = () => {
    STATE.networkActiveNode = null;
    renderNetworkSection();
  };
  byId("banner-inspect-btn").onclick = () => openNode(node);
}

export function renderNetworkSection() {
  renderSelectionBanner(STATE.networkActiveNode);
  renderSkillEmployerNetwork(
    byId("skill-employer-network-chart"),
    DATA,
    { category: STATE.networkCategory, activeNode: STATE.networkActiveNode },
    {
      onNodeClick: (node) => {
        STATE.networkActiveNode = toggleNode(STATE.networkActiveNode, node);
        renderNetworkSection();
      },
      onLinkClick: openIntersectionModal
    }
  );
}

/** @param {string} category  a skill category, or ALL */
export function setNetworkCategory(category) {
  STATE.networkCategory = category;
  STATE.networkActiveNode = null;
  renderNetworkSection();
}

export function renderHeatmapSection() {
  renderSkillEmployerHeatmap(byId("skill-employer-heatmap"), DATA, {
    onCellClick: openIntersectionModal,
    onSkillClick: openSkillModal,
    onCompanyClick: openCompanyModal
  });
}
