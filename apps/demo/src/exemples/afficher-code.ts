import "../app.css";

export function afficherCode(source: string) {
  const code = document.getElementById("code");
  if (code) code.textContent = source.trim();
}
