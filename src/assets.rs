pub const GITHUB_CSS_LIGHT: &str = include_str!("../assets/github-markdown.css");
pub const GITHUB_CSS_DARK: &str = include_str!("../assets/github-markdown-dark.css");
pub const APP_JS: &str = include_str!("../assets/app.js");
pub const VIEWER_CSS: &str = include_str!("../assets/viewer.css");


pub fn full_page(title: &str, sidebar_html: &str, content_html: &str, current_path: &str) -> String {
    format!(
        r#"<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="current-path" content="{current_path}">
<title>{title} — mdpreview</title>
<!-- Apply saved theme BEFORE stylesheets render to avoid flash -->
<script>!function(){{var t=localStorage.getItem("mdpreview-theme")||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}}();</script>
<style id="css-light" media="all">{GITHUB_CSS_LIGHT}</style>
<style id="css-dark"  media="not all">{GITHUB_CSS_DARK}</style>
<!-- Activate the right stylesheet immediately (before first paint) -->
<script>!function(){{var d=document.documentElement.dataset.theme==="dark";document.getElementById("css-light").media=d?"not all":"all";document.getElementById("css-dark").media=d?"all":"not all";}}();</script>
<script>!function(){{var ln=localStorage.getItem("mdpreview-line-numbers")||"on";document.documentElement.dataset.lineNumbers=ln;}}();</script>
<style>
{VIEWER_CSS}
</style>
</head>
<body>
<div id="reconnect-banner">Reconnecting to live reload server…</div>
<nav id="sidebar">
  <div id="sidebar-header">
    <span>Explorer</span>
    <div id="sidebar-actions">
      <button id="ln-btn" onclick="toggleLineNumbers()" title="Toggle line numbers" aria-label="Toggle line numbers">
        <svg viewBox="0 0 16 16"><path d="M5 11.5a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5zm0-4a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5zm0-4a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5zm-3 1V3.5h-.5v-.4h.9V5zm-.5 4h.9v.4h-.5v.4h.5v.4h-.9v-.4h.5v-.4h-.5zm0 4h.9V14h-.5v-1.2h-.4z"/></svg>
      </button>
      <button id="theme-btn" onclick="toggleTheme()" title="Toggle light / dark theme" aria-label="Toggle theme">
        <!-- Moon: shown in light mode (click → switch to dark) -->
        <svg id="icon-moon" viewBox="0 0 16 16"><path d="M9.598 1.591a.749.749 0 0 1 .785-.175 7 7 0 1 1-8.967 8.967.75.75 0 0 1 .961-.96 5.5 5.5 0 0 0 7.046-7.046.749.749 0 0 1 .175-.786zm1.616 1.945a7 7 0 0 1-7.678 7.678 5.5 5.5 0 1 0 7.678-7.678z"/></svg>
        <!-- Sun: shown in dark mode (click → switch to light) -->
        <svg id="icon-sun"  viewBox="0 0 16 16"><path d="M8 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm0 1a5 5 0 1 0 0-10A5 5 0 0 0 8 13zm-.75-9.25a.75.75 0 0 1 1.5 0v1.5a.75.75 0 0 1-1.5 0v-1.5zm0 9a.75.75 0 0 1 1.5 0v1.5a.75.75 0 0 1-1.5 0v-1.5zM2.166 3.227a.75.75 0 0 1 1.06 0l1.061 1.06a.75.75 0 0 1-1.06 1.061L2.165 4.288a.75.75 0 0 1 0-1.061zm8.508 8.507a.75.75 0 0 1 1.06 0l1.061 1.061a.75.75 0 0 1-1.06 1.06l-1.061-1.06a.75.75 0 0 1 0-1.061zM.75 7.25a.75.75 0 0 1 0 1.5H-.75a.75.75 0 0 1 0-1.5H.75zm14 0a.75.75 0 0 1 0 1.5h-1.5a.75.75 0 0 1 0-1.5h1.5zM3.227 13.834a.75.75 0 0 1 0-1.06l1.06-1.061a.75.75 0 0 1 1.061 1.06l-1.06 1.061a.75.75 0 0 1-1.061 0zm8.507-8.507a.75.75 0 0 1 0-1.061l1.06-1.06a.75.75 0 1 1 1.061 1.06l-1.06 1.061a.75.75 0 0 1-1.061 0z"/></svg>
      </button>
    </div>
  </div>
  {sidebar_html}
</nav>
<main id="content">
  <article class="markdown-body">{content_html}</article>
</main>
<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
<script>{APP_JS}</script>
</body>
</html>"#
    )
}
