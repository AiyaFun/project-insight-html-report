#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const [inputPath, outputPath] = process.argv.slice(2);

if (!inputPath || !outputPath) {
  console.error("Usage: node render-report.mjs input.json output.html");
  process.exit(1);
}

const raw = fs.readFileSync(inputPath, "utf8");
const data = JSON.parse(raw);

const painPoints = Array.isArray(data.painPoints) ? data.painPoints : [];
const managementReviews = Array.isArray(data.managementReviews) ? data.managementReviews : [];
const inversionChecks = Array.isArray(data.inversionChecks) ? data.inversionChecks : [];
const personaReviews = Array.isArray(data.personaReviews) ? data.personaReviews : [];
const targetUserDecision = data.targetUserDecision || null;
const promotionPlans = Array.isArray(data.promotionPlans) ? data.promotionPlans : [];
const sections = data.sections || {};
const context = data.context || {};
const conclusion = data.conclusion || {};

const scoredPainPoints = painPoints
  .map((pain) => ({
    ...pain,
    score: scorePain(pain)
  }))
  .sort((a, b) => b.score - a.score);

const reportDate = data.reportDate || new Date().toLocaleString("zh-CN");
const topPain = scoredPainPoints[0];

const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(data.projectName || "项目洞察报告")}</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f4f6f8;
      --surface: #ffffff;
      --surface-soft: #f9fafc;
      --surface-strong: #ecf1f8;
      --ink: #17202e;
      --ink-soft: #3f4d63;
      --muted: #6e7a8c;
      --line: #d8dee8;
      --line-soft: #e8edf4;
      --accent: #2857bd;
      --accent-soft: #e9efff;
      --accent-ink: #123887;
      --risk: #9f2f43;
      --risk-soft: #fff0f3;
      --warn: #8d5a13;
      --warn-soft: #fff5e3;
      --ok: #16724c;
      --ok-soft: #e8f6ef;
      --radius: 14px;
      --shadow: 0 24px 60px rgb(22 32 46 / 0.08);
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #111823;
        --surface: #182231;
        --surface-soft: #131c29;
        --surface-strong: #202d3f;
        --ink: #eef3f8;
        --ink-soft: #c9d3df;
        --muted: #95a3b5;
        --line: #314057;
        --line-soft: #26364c;
        --accent: #8fb0ff;
        --accent-soft: #233354;
        --accent-ink: #dce6ff;
        --risk: #ff9cac;
        --risk-soft: #422332;
        --warn: #ffd08a;
        --warn-soft: #3d301d;
        --ok: #7fe0ad;
        --ok-soft: #17382a;
        --shadow: 0 24px 70px rgb(0 0 0 / 0.32);
      }
    }

    * {
      box-sizing: border-box;
      min-width: 0;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      color: var(--ink);
      background:
        linear-gradient(180deg, var(--surface-strong), var(--bg) 260px),
        var(--bg);
      line-height: 1.62;
      text-rendering: optimizeLegibility;
      overflow-x: hidden;
    }

    a {
      color: var(--accent);
      text-decoration: none;
    }

    a:hover {
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .page {
      width: 100%;
      max-width: 1240px;
      margin: 0 auto;
      padding: clamp(16px, 3vw, 34px);
    }

    .report-hero {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
      gap: clamp(18px, 4vw, 44px);
      align-items: stretch;
      padding: clamp(22px, 4vw, 40px);
      border: 1px solid var(--line);
      border-radius: var(--radius);
      background: var(--surface);
      box-shadow: var(--shadow);
      max-width: 100%;
    }

    .report-hero > *,
    .layout > *,
    .stack,
    .report-section,
    .side-panel,
    .verdict-card,
    .fact,
    .role-card {
      min-width: 0;
    }

    .report-label {
      margin: 0 0 14px;
      color: var(--accent);
      font-size: 13px;
      font-weight: 700;
    }

    h1, h2, h3, p {
      margin: 0;
    }

    h1 {
      max-width: 760px;
      font-size: clamp(28px, 5vw, 52px);
      line-height: 1.05;
      letter-spacing: 0;
      overflow-wrap: anywhere;
    }

    h2 {
      font-size: clamp(18px, 2.3vw, 24px);
      line-height: 1.25;
      letter-spacing: 0;
    }

    h3 {
      font-size: 15px;
      line-height: 1.35;
      letter-spacing: 0;
    }

    .subtitle {
      max-width: 760px;
      margin-top: 16px;
      color: var(--ink-soft);
      font-size: 17px;
      overflow-wrap: anywhere;
    }

    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 24px;
      min-width: 0;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      min-height: 30px;
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 5px 11px;
      color: var(--ink-soft);
      background: var(--surface-soft);
      font-size: 12px;
      font-weight: 650;
      white-space: nowrap;
      max-width: 100%;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .pill.good {
      border-color: color-mix(in srgb, var(--ok) 32%, var(--line));
      color: var(--ok);
      background: var(--ok-soft);
    }

    .pill.warn {
      border-color: color-mix(in srgb, var(--warn) 32%, var(--line));
      color: var(--warn);
      background: var(--warn-soft);
    }

    .pill.risk {
      border-color: color-mix(in srgb, var(--risk) 32%, var(--line));
      color: var(--risk);
      background: var(--risk-soft);
    }

    .verdict-card {
      display: grid;
      align-content: space-between;
      gap: 18px;
      min-height: 100%;
      border-radius: calc(var(--radius) - 2px);
      border: 1px solid var(--line);
      background:
        linear-gradient(145deg, var(--accent-soft), transparent 74%),
        var(--surface-soft);
      padding: 20px;
    }

    .verdict-card .small {
      color: var(--muted);
      font-size: 13px;
      font-weight: 700;
    }

    .verdict-card strong {
      display: block;
      margin-top: 7px;
      color: var(--accent-ink);
      font-size: 22px;
      line-height: 1.22;
      letter-spacing: 0;
    }

    .verdict-card p {
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }

    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(270px, 320px);
      gap: 22px;
      margin-top: 22px;
      align-items: start;
    }

    .stack {
      display: grid;
      gap: 18px;
    }

    .report-section,
    .side-panel {
      border: 1px solid var(--line);
      border-radius: var(--radius);
      background: var(--surface);
    }

    .report-section {
      padding: clamp(18px, 2.6vw, 28px);
    }

    .summary {
      border-color: color-mix(in srgb, var(--accent) 28%, var(--line));
      background:
        linear-gradient(90deg, var(--accent-soft), transparent 62%),
        var(--surface);
    }

    .section-head {
      display: grid;
      gap: 8px;
      max-width: 780px;
      margin-bottom: 16px;
    }

    .section-head p {
      color: var(--muted);
      font-size: 14px;
      overflow-wrap: anywhere;
    }

    .context-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .fact {
      min-height: 112px;
      border-radius: calc(var(--radius) - 4px);
      border: 1px solid var(--line-soft);
      background: var(--surface-soft);
      padding: 14px;
    }

    .fact span,
    .mini-label {
      display: block;
      color: var(--muted);
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 7px;
    }

    .fact p {
      color: var(--ink);
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .evidence-box {
      margin-top: 14px;
      border-radius: calc(var(--radius) - 4px);
      border: 1px solid var(--line-soft);
      background: var(--surface-soft);
      padding: 14px;
    }

    .insight-list {
      display: grid;
      gap: 10px;
      margin-top: 12px;
      padding: 0;
      list-style: none;
      counter-reset: insight;
    }

    .insight-list li {
      counter-increment: insight;
      display: grid;
      grid-template-columns: 34px minmax(0, 1fr);
      gap: 12px;
      align-items: start;
      padding: 12px 0;
      border-top: 1px solid var(--line-soft);
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }

    .insight-list li:first-child {
      border-top: 0;
      padding-top: 0;
    }

    .insight-list li::before {
      content: counter(insight);
      width: 30px;
      height: 30px;
      display: inline-grid;
      place-items: center;
      border-radius: 999px;
      color: var(--accent);
      background: var(--accent-soft);
      font-size: 12px;
      font-weight: 800;
    }

    .report-section.risk .insight-list li::before {
      color: var(--risk);
      background: var(--risk-soft);
    }

    .report-section.warn .insight-list li::before {
      color: var(--warn);
      background: var(--warn-soft);
    }

    .report-section.good .insight-list li::before {
      color: var(--ok);
      background: var(--ok-soft);
    }

    .table-wrap {
      width: 100%;
      margin-top: 14px;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    table {
      width: 100%;
      min-width: 760px;
      border-collapse: separate;
      border-spacing: 0 8px;
    }

    th {
      padding: 0 12px 4px;
      color: var(--muted);
      font-size: 12px;
      text-align: left;
      font-weight: 800;
      white-space: nowrap;
    }

    td {
      padding: 13px 12px;
      vertical-align: top;
      color: var(--ink-soft);
      background: var(--surface-soft);
      border-top: 1px solid var(--line-soft);
      border-bottom: 1px solid var(--line-soft);
      font-size: 14px;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    td:first-child {
      border-left: 1px solid var(--line-soft);
      border-top-left-radius: 10px;
      border-bottom-left-radius: 10px;
      color: var(--ink);
      font-weight: 700;
    }

    td:last-child {
      border-right: 1px solid var(--line-soft);
      border-top-right-radius: 10px;
      border-bottom-right-radius: 10px;
    }

    .score {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 54px;
      min-height: 30px;
      border-radius: 999px;
      color: var(--accent);
      background: var(--accent-soft);
      font-size: 13px;
      font-weight: 800;
    }

    .score.hot {
      color: var(--risk);
      background: var(--risk-soft);
    }

    .score.good {
      color: var(--ok);
      background: var(--ok-soft);
    }

    .role-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-top: 14px;
    }

    .role-card {
      border-radius: calc(var(--radius) - 4px);
      border: 1px solid var(--line-soft);
      background: var(--surface-soft);
      padding: 15px;
    }

    .role-card h3 {
      margin-bottom: 10px;
    }

    .role-card dl {
      display: grid;
      gap: 8px;
      margin: 0;
    }

    .role-card div {
      display: grid;
      gap: 3px;
    }

    .role-card dt {
      color: var(--muted);
      font-size: 12px;
      font-weight: 800;
    }

    .role-card dd {
      margin: 0;
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }

    .review-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-top: 14px;
    }

    .review-card {
      display: grid;
      gap: 12px;
      align-content: start;
      border-radius: calc(var(--radius) - 4px);
      border: 1px solid var(--line-soft);
      background: var(--surface-soft);
      padding: 15px;
    }

    .review-card h3 {
      color: var(--ink);
      font-size: 16px;
    }

    .review-card dl {
      display: grid;
      gap: 9px;
      margin: 0;
    }

    .review-card div {
      display: grid;
      gap: 3px;
    }

    .review-card dt {
      color: var(--muted);
      font-size: 12px;
      font-weight: 800;
    }

    .review-card dd {
      margin: 0;
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }

    .review-card .gate {
      color: var(--accent-ink);
      font-weight: 750;
    }

    .review-card.risk {
      background:
        linear-gradient(120deg, var(--risk-soft), transparent 70%),
        var(--surface-soft);
    }

    .persona-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin-top: 14px;
    }

    .persona-card {
      display: grid;
      gap: 12px;
      align-content: start;
      min-height: 260px;
      border-radius: calc(var(--radius) - 4px);
      border: 1px solid var(--line-soft);
      background: var(--surface-soft);
      padding: 15px;
    }

    .persona-card header {
      display: grid;
      gap: 5px;
    }

    .persona-card h3 {
      color: var(--ink);
      font-size: 16px;
    }

    .persona-card .scene {
      color: var(--muted);
      font-size: 13px;
      line-height: 1.45;
    }

    .persona-quote {
      border-left: 3px solid var(--accent);
      padding-left: 10px;
      color: var(--accent-ink);
      font-weight: 750;
      line-height: 1.48;
    }

    .persona-card dl {
      display: grid;
      gap: 9px;
      margin: 0;
    }

    .persona-card div {
      display: grid;
      gap: 3px;
    }

    .persona-card dt {
      color: var(--muted);
      font-size: 12px;
      font-weight: 800;
    }

    .persona-card dd {
      margin: 0;
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }

    .target-decision {
      background:
        linear-gradient(135deg, var(--accent-soft), transparent 58%),
        var(--surface);
    }

    .target-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
      gap: 12px;
      margin-top: 14px;
    }

    .target-card {
      display: grid;
      gap: 8px;
      align-content: start;
      border-radius: calc(var(--radius) - 4px);
      border: 1px solid var(--line-soft);
      background: var(--surface-soft);
      padding: 15px;
    }

    .target-card.primary {
      border-color: var(--accent);
      background: var(--accent-soft);
    }

    .target-card span {
      color: var(--muted);
      font-size: 12px;
      font-weight: 800;
    }

    .target-card strong {
      color: var(--accent-ink);
      font-size: 20px;
      line-height: 1.28;
      overflow-wrap: anywhere;
    }

    .target-card p {
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }

    .target-list-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-top: 12px;
    }

    .target-note {
      border-radius: calc(var(--radius) - 4px);
      border: 1px solid var(--line-soft);
      background: var(--surface-soft);
      padding: 14px;
    }

    .target-note h3 {
      margin-bottom: 8px;
      color: var(--ink);
      font-size: 14px;
    }

    .promotion-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin-top: 14px;
    }

    .promotion-card {
      display: grid;
      gap: 12px;
      align-content: start;
      border-radius: calc(var(--radius) - 4px);
      border: 1px solid var(--line-soft);
      background: var(--surface-soft);
      padding: 15px;
    }

    .promotion-card h3 {
      color: var(--ink);
      font-size: 17px;
    }

    .platform-fit {
      display: inline-flex;
      width: fit-content;
      max-width: 100%;
      border-radius: 999px;
      padding: 5px 9px;
      color: var(--accent-ink);
      background: var(--accent-soft);
      font-size: 12px;
      font-weight: 800;
      overflow-wrap: anywhere;
    }

    .promotion-card dl {
      display: grid;
      gap: 10px;
      margin: 0;
    }

    .promotion-card div {
      display: grid;
      gap: 4px;
    }

    .promotion-card dt {
      color: var(--muted);
      font-size: 12px;
      font-weight: 800;
    }

    .promotion-card dd {
      margin: 0;
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }

    .compact-list {
      display: grid;
      gap: 5px;
      margin: 0;
      padding-left: 18px;
      color: var(--ink-soft);
    }

    .compact-list li {
      overflow-wrap: anywhere;
    }

    aside {
      position: sticky;
      top: 18px;
      display: grid;
      gap: 16px;
    }

    .side-panel {
      padding: 18px;
    }

    .side-panel h2 {
      font-size: 16px;
    }

    .side-panel .insight-list li {
      grid-template-columns: 28px minmax(0, 1fr);
      gap: 10px;
      font-size: 14px;
    }

    .side-panel .insight-list li::before {
      width: 24px;
      height: 24px;
      font-size: 11px;
    }

    .actions .insight-list li {
      color: var(--ink);
      font-weight: 700;
    }

    .sources ul {
      margin: 12px 0 0;
      padding-left: 18px;
      color: var(--ink-soft);
    }

    .sources li + li {
      margin-top: 8px;
    }

    .empty {
      color: var(--muted);
      margin-top: 10px;
    }

    @media (max-width: 980px) {
      html,
      body {
        width: 100%;
        max-width: 100%;
        overflow-x: hidden;
      }

      .page {
        width: 100vw;
        max-width: 100vw;
        margin: 0;
        padding: 12px;
        overflow: hidden;
      }

      .report-hero,
      .layout {
        grid-template-columns: 1fr;
      }

      .report-hero,
      .report-section,
      .side-panel {
        width: calc(100vw - 24px);
        max-width: calc(100vw - 24px);
        overflow: hidden;
      }

      .layout,
      .stack,
      aside {
        width: calc(100vw - 24px);
        max-width: calc(100vw - 24px);
      }

      .meta {
        display: grid;
        grid-template-columns: 1fr;
        align-items: start;
      }

      .pill {
        width: 100%;
        white-space: normal;
        word-break: break-all;
        justify-content: flex-start;
      }

      .persona-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .promotion-grid {
        grid-template-columns: 1fr;
      }

      .review-grid {
        grid-template-columns: 1fr;
      }

      aside {
        position: static;
      }
    }

    @media (max-width: 700px) {
      html,
      body {
        width: 100%;
        max-width: 100%;
        overflow-x: hidden;
      }

      .page {
        width: 100vw;
        max-width: 100vw;
        margin: 0;
        padding: 12px;
        overflow: hidden;
      }

      .report-hero,
      .report-section,
      .side-panel {
        border-radius: 12px;
        width: calc(100vw - 24px);
        max-width: calc(100vw - 24px);
        overflow: hidden;
      }

      .report-hero {
        grid-template-columns: minmax(0, 1fr);
      }

      .layout,
      .stack,
      aside {
        width: calc(100vw - 24px);
        max-width: calc(100vw - 24px);
      }

      .context-grid,
      .role-grid,
      .review-grid,
      .target-grid,
      .target-list-grid,
      .promotion-grid,
      .persona-grid {
        grid-template-columns: 1fr;
      }

      .meta {
        display: grid;
        grid-template-columns: 1fr;
        gap: 6px;
        align-items: start;
      }

      .pill {
        width: 100%;
        white-space: normal;
        word-break: break-all;
        justify-content: flex-start;
      }

      .insight-list li {
        grid-template-columns: 30px minmax(0, 1fr);
      }

      .subtitle,
      .section-head p,
      .verdict-card p,
      .fact p,
      .insight-list li,
      .role-card dd,
      .review-card dd,
      .target-card p,
      .promotion-card dd,
      .persona-card dd,
      .persona-quote {
        overflow-wrap: anywhere;
        word-break: break-all;
      }
    }

    @media print {
      body {
        background: #ffffff;
      }

      .page {
        width: 100%;
        padding: 0;
      }

      .report-hero,
      .report-section,
      .side-panel {
        box-shadow: none;
        break-inside: avoid;
      }

      aside {
        position: static;
      }
    }
  </style>
</head>
<body>
  <main class="page">
    <header class="report-hero">
      <div>
        <p class="report-label">项目洞察报告</p>
        <h1>${escapeHtml(data.projectName || "项目洞察报告")}</h1>
        <p class="subtitle">${escapeHtml(data.oneLine || "用多视角判断一个项目是否值得继续投入。")}</p>
        <div class="meta">
          ${tag(`生成时间：${reportDate}`)}
          ${tag(`置信度：${confidenceText(conclusion.confidence)}`, confidenceClass(conclusion.confidence))}
          ${tag(conclusion.recommendation || "先做最小体验项目", "good")}
        </div>
      </div>

      <div class="verdict-card" aria-label="核心判断">
        <div>
          <span class="small">核心判断</span>
          <strong>${escapeHtml(conclusion.recommendation || "先做最小体验项目")}</strong>
        </div>
        <p>${escapeHtml(conclusion.nextStep || "找 5 个目标用户做一次真实任务观察。")}</p>
      </div>
    </header>

    <div class="layout">
      <div class="stack">
        <section class="report-section summary">
          <div class="section-head">
            <h2>先给结论</h2>
            <p>这部分只回答一个问题：现在最值得做的下一步是什么。</p>
          </div>
          <p>${escapeHtml(conclusion.verdict || "信息还不够完整，建议先验证核心痛点，再决定是否做成完整产品。")}</p>
        </section>

        <section class="report-section">
          <div class="section-head">
            <h2>项目上下文</h2>
            <p>先把用户、场景、任务和替代方案钉住，避免后面的判断发散。</p>
          </div>
          <div class="context-grid">
            ${fact("目标人群", listText(context.targetUsers))}
            ${fact("核心场景", listText(context.scenes))}
            ${fact("用户任务", listText(context.jobs))}
            ${fact("当前替代方案", listText(context.alternatives))}
          </div>
          ${renderEvidence(context.evidence)}
        </section>

        <section class="report-section">
          <div class="section-head">
            <h2>痛点优先级</h2>
            <p>${topPain ? `当前最高优先级是“${escapeHtml(topPain.name || "未命名痛点")}”，机会分 ${topPain.score}。` : "还没有可排序的痛点，建议先补 1 到 3 个真实观察。"}</p>
          </div>
          ${renderPainTable(scoredPainPoints)}
        </section>

        ${sectionBlock("用户视角", "谁真的需要它，以及他现在为什么绕路。", sections.userPerspective)}
        ${renderManagementReviews(managementReviews)}
        ${renderInversionChecks(inversionChecks)}
        ${renderPersonaReviews(personaReviews)}
        ${renderTargetUserDecision(targetUserDecision)}
        ${renderPromotionPlans(promotionPlans)}
        ${sectionBlock("痛点证据", "把判断分成事实、观察和仍然缺失的信息。", sections.painEvidence)}
        ${sectionBlock("逆向思维：失败路径", "先问它会怎样失败，再反推哪些坑必须避开。", sections.inversion, "risk")}
        ${sectionBlock("反方视角", "把反对意见说完整，避免只筛选支持自己的证据。", sections.opposition, "warn")}
        ${renderIncentives(sections.incentives)}
        ${sectionBlock("扩展视角", "哪些方向未来值得长出来，但不是第一天就做。", sections.expansion)}
        ${sectionBlock("不要过早扩展", "这些方向会让验证变慢、变贵或变虚。", sections.doNotExpandYet, "warn")}
        ${sectionBlock("能力圈判断", "哪些事情现在能做，哪些需要外部资源或进一步学习。", sections.capability)}
        ${sectionBlock("最小体验实验", "用本周能执行的动作验证核心假设。", sections.smallestExperiment, "good")}
      </div>

      <aside>
        <section class="side-panel">
          <h2>关键风险</h2>
          ${list(data.risks)}
        </section>
        <section class="side-panel actions">
          <h2>本周行动</h2>
          ${orderedList(data.actions)}
        </section>
        ${renderSources(data.sources)}
      </aside>
    </div>
  </main>
</body>
</html>`;

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, html);
console.log(outputPath);

function scorePain(pain) {
  const severity = Number(pain.severity || 1);
  const frequency = Number(pain.frequency || 1);
  const evidence = Number(pain.evidence || 1);
  const difficulty = Number(pain.difficulty || 1);
  return Math.round((severity * 2 + frequency * 1.6 + evidence * 1.8 - difficulty * 1.2) * 10) / 10;
}

function sectionBlock(title, description, items, tone = "") {
  if (!Array.isArray(items) || items.length === 0) return "";
  return `<section class="report-section ${tone}">
    <div class="section-head">
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(description)}</p>
    </div>
    ${list(items)}
  </section>`;
}

function renderPainTable(items) {
  if (!items.length) return `<p class="empty">暂无痛点评分。建议先补充至少 1 个痛点。</p>`;
  return `<div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>痛点</th>
          <th>严重度</th>
          <th>频率</th>
          <th>证据</th>
          <th>难度</th>
          <th>机会分</th>
          <th>备注</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((item) => `<tr>
          <td>${escapeHtml(item.name || "")}</td>
          <td>${escapeHtml(item.severity || "")}</td>
          <td>${escapeHtml(item.frequency || "")}</td>
          <td>${escapeHtml(item.evidence || "")}</td>
          <td>${escapeHtml(item.difficulty || "")}</td>
          <td><span class="score ${item.score >= 15 ? "hot" : item.score >= 12 ? "good" : ""}">${item.score}</span></td>
          <td>${escapeHtml(item.note || "")}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </div>`;
}

function renderEvidence(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<div class="evidence-box">
    <span class="mini-label">已有证据</span>
    ${list(items)}
  </div>`;
}

function renderIncentives(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<section class="report-section">
    <div class="section-head">
      <h2>激励结构</h2>
      <p>看清谁受益、谁付费、谁承担风险，避免价值链错位。</p>
    </div>
    <div class="role-grid">
      ${items.map((item) => `<article class="role-card">
        <h3>${escapeHtml(item.role || "角色")}</h3>
        <dl>
          <div>
            <dt>想得到什么</dt>
            <dd>${escapeHtml(item.wants || "待补充")}</dd>
          </div>
          <div>
            <dt>付出成本</dt>
            <dd>${escapeHtml(item.cost || "待补充")}</dd>
          </div>
          <div>
            <dt>动力判断</dt>
            <dd>${escapeHtml(item.motivation || "待验证")}</dd>
          </div>
        </dl>
      </article>`).join("")}
    </div>
  </section>`;
}

function renderManagementReviews(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<section class="report-section">
    <div class="section-head">
      <h2>成熟管理者监督审查</h2>
      <p>用公司管理层的监督口径卡一遍项目：战略、财务、运营、产品、技术、增长和合规。</p>
    </div>
    <div class="review-grid">
      ${items.map((item) => `<article class="review-card">
        <h3>${escapeHtml(item.role || "管理角色")}</h3>
        <dl>
          <div>
            <dt>监督重点</dt>
            <dd>${escapeHtml(item.focus || "待补充")}</dd>
          </div>
          <div>
            <dt>危险信号</dt>
            <dd>${escapeHtml(item.redFlag || "待补充")}</dd>
          </div>
          <div>
            <dt>决策门槛</dt>
            <dd class="gate">${escapeHtml(item.decisionGate || "待补充")}</dd>
          </div>
          <div>
            <dt>管理方法</dt>
            <dd>${escapeHtml(item.method || "待补充")}</dd>
          </div>
        </dl>
      </article>`).join("")}
    </div>
  </section>`;
}

function renderInversionChecks(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<section class="report-section risk">
    <div class="section-head">
      <h2>多重逆向思维检查</h2>
      <p>不问“怎么成功”，先从多个方向问“怎样会失败”，再反推必须避开的坑。</p>
    </div>
    <div class="review-grid">
      ${items.map((item) => `<article class="review-card risk">
        <h3>${escapeHtml(item.angle || "逆向角度")}</h3>
        <dl>
          <div>
            <dt>失败问题</dt>
            <dd class="gate">${escapeHtml(item.failureQuestion || "待补充")}</dd>
          </div>
          <div>
            <dt>风险信号</dt>
            <dd>${escapeHtml(item.riskSignal || "待补充")}</dd>
          </div>
          <div>
            <dt>预防方法</dt>
            <dd>${escapeHtml(item.prevention || "待补充")}</dd>
          </div>
        </dl>
      </article>`).join("")}
    </div>
  </section>`;
}

function renderPersonaReviews(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<section class="report-section">
    <div class="section-head">
      <h2>12 个不同人群体验评价</h2>
      <p>把项目放到不同人群和岗位里试一遍，分别看价值、阻力和下一步方法。</p>
    </div>
    <div class="persona-grid">
      ${items.map((item) => `<article class="persona-card">
        <header>
          <h3>${escapeHtml(item.persona || "未命名人群")}</h3>
          <p class="scene">${escapeHtml(item.scene || "使用场景待补充")}</p>
        </header>
        <p class="persona-quote">${escapeHtml(item.firstReaction || "第一反应待补充")}</p>
        <dl>
          <div>
            <dt>正向评价</dt>
            <dd>${escapeHtml(item.positive || "待补充")}</dd>
          </div>
          <div>
            <dt>担忧</dt>
            <dd>${escapeHtml(item.concern || "待补充")}</dd>
          </div>
          <div>
            <dt>建议方法</dt>
            <dd>${escapeHtml(item.method || "待补充")}</dd>
          </div>
        </dl>
      </article>`).join("")}
    </div>
  </section>`;
}

function renderTargetUserDecision(decision) {
  if (!decision || typeof decision !== "object") return "";
  const primary = decision.primary || decision.primaryTargetUser || "";
  const secondary = decision.secondary || decision.secondaryTargetUser || "";
  const notPriority = Array.isArray(decision.notPriority)
    ? decision.notPriority
    : Array.isArray(decision.notPriorityUsers)
      ? decision.notPriorityUsers
      : [];
  const evidence = Array.isArray(decision.evidence) ? decision.evidence : [];
  const hasContent = primary || secondary || notPriority.length || decision.reason || evidence.length || decision.nextValidation;
  if (!hasContent) return "";

  return `<section class="report-section target-decision">
    <div class="section-head">
      <h2>最终目标用户判断</h2>
      <p>12 类人群体验之后，必须收敛到第一优先服务的人群，避免谁都想服务。</p>
    </div>
    <div class="target-grid">
      <article class="target-card primary">
        <span>首选目标用户</span>
        <strong>${escapeHtml(primary || "待判断")}</strong>
        <p>${escapeHtml(decision.reason || "请写清为什么先服务这类人，而不是平均服务所有人。")}</p>
      </article>
      <article class="target-card">
        <span>备选目标用户</span>
        <strong>${escapeHtml(secondary || "待判断")}</strong>
        <p>${escapeHtml(decision.nextValidation || "用最小实验验证首选人群是否真的有强痛点和行动意愿。")}</p>
      </article>
    </div>
    <div class="target-list-grid">
      <article class="target-note">
        <h3>暂不优先服务的人群</h3>
        ${list(notPriority)}
      </article>
      <article class="target-note">
        <h3>判断依据</h3>
        ${list(evidence)}
      </article>
    </div>
  </section>`;
}

function renderPromotionPlans(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<section class="report-section">
    <div class="section-head">
      <h2>小红书 / 抖音 / 视频号推广方案</h2>
      <p>把目标用户判断转成可测试的内容和转化动作，先用小预算验证渠道适配度。</p>
    </div>
    <div class="promotion-grid">
      ${items.map((item) => `<article class="promotion-card">
        <header>
          <h3>${escapeHtml(item.platform || "推广渠道")}</h3>
          <span class="platform-fit">${escapeHtml(item.bestFor || "适合人群待判断")}</span>
        </header>
        <dl>
          <div>
            <dt>内容定位</dt>
            <dd>${escapeHtml(item.contentAngle || "待补充")}</dd>
          </div>
          <div>
            <dt>首批选题</dt>
            <dd>${compactList(item.firstTopics)}</dd>
          </div>
          <div>
            <dt>转化路径</dt>
            <dd>${escapeHtml(item.conversionPath || "待补充")}</dd>
          </div>
          <div>
            <dt>测试指标</dt>
            <dd>${compactList(item.testMetrics)}</dd>
          </div>
          <div>
            <dt>注意事项</dt>
            <dd>${compactList(item.cautions)}</dd>
          </div>
        </dl>
      </article>`).join("")}
    </div>
  </section>`;
}

function renderSources(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<section class="side-panel sources">
    <h2>来源</h2>
    <ul>
      ${items.map((source) => `<li><a href="${escapeAttr(source.url || "#")}">${escapeHtml(source.label || source.url || "source")}</a></li>`).join("")}
    </ul>
  </section>`;
}

function fact(label, value) {
  return `<div class="fact"><span>${escapeHtml(label)}</span><p>${escapeHtml(value || "待补充")}</p></div>`;
}

function list(items) {
  if (!Array.isArray(items) || items.length === 0) return `<p class="empty">待补充。</p>`;
  return `<ol class="insight-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>`;
}

function orderedList(items) {
  return list(items);
}

function compactList(items) {
  if (Array.isArray(items) && items.length) {
    return `<ul class="compact-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  }
  if (typeof items === "string" && items.trim()) {
    return escapeHtml(items);
  }
  return "待补充";
}

function listText(items) {
  if (Array.isArray(items)) return items.join("；");
  return items || "";
}

function tag(text, tone = "") {
  return `<span class="pill ${tone}">${escapeHtml(text)}</span>`;
}

function confidenceText(confidence) {
  if (confidence === "high") return "高";
  if (confidence === "low") return "低";
  return "中";
}

function confidenceClass(confidence) {
  if (confidence === "high") return "good";
  if (confidence === "low") return "warn";
  return "";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}
