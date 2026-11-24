// Prints the current page in the light theme (dark backgrounds waste ink),
// then puts the user's theme back.
export function printPage() {
  const root = document.documentElement;
  const previous = root.getAttribute("data-theme");
  root.setAttribute("data-theme", "light");
  const restore = () => {
    if (previous) root.setAttribute("data-theme", previous);
    window.removeEventListener("afterprint", restore);
  };
  window.addEventListener("afterprint", restore);
  setTimeout(() => window.print(), 50);
}