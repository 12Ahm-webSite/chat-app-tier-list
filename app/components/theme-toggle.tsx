"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";

export function ThemeToggle() {
  useEffect(() => {
    const savedTheme = window.localStorage.getItem("catl-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

    document.documentElement.classList.toggle(
      "dark",
      savedTheme ? savedTheme === "dark" : prefersDark,
    );
  }, []);

  function toggleTheme() {
    const root = document.documentElement;
    const shouldUseDark = !root.classList.contains("dark");

    root.classList.toggle("dark", shouldUseDark);
    window.localStorage.setItem("catl-theme", shouldUseDark ? "dark" : "light");
  }

  return (
    <button
      type="button"
      aria-label="Toggle theme"
      title="Toggle theme"
      onClick={toggleTheme}
      className="inline-flex size-10 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-800 shadow-sm transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#1E1E1E] dark:text-zinc-100 dark:hover:bg-zinc-800"
    >
      <Moon size={18} className="dark:hidden" />
      <Sun size={18} className="hidden dark:block" />
    </button>
  );
}
