// Ikon garis sederhana (tanpa library) untuk menu & tombol.
const PATHS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  activity: "M3 12h4l3-8 4 16 3-8h4",
  calculator:
    "M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M8.5 7.5h7 M8.5 12h.01 M12 12h.01 M15.5 12h.01 M8.5 16h.01 M12 16h.01 M15.5 16h.01",
  users:
    "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1 M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M21 20v-1a4 4 0 0 0-3-3.87 M15.5 4.13a3.5 3.5 0 0 1 0 6.75",
  history: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
  chart: "M3 20h18 M6 20v-8 M11 20V5 M16 20v-6 M21 20",
  shield: "M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.500-8-9V6z M9 12l2 2 4-4",
  coins:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M15 9.5c-.5-1-1.600-1.500-3-1.500-1.700 0-3 .8-3 2s1 1.700 3 2 3 .8 3 2-1.300 2-3 2c-1.400 0-2.500-.5-3-1.500 M12 6.500V8 M12 16v1.500",
  sparkles:
    "M11 3l1.800 4.700L17.500 9.500l-4.700 1.800L11 16l-1.800-4.700L4.500 9.500l4.700-1.800z M18.500 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
  box: "M21 8l-9-5-9 5 9 5 9-5z M3 8v8l9 5 9-5V8 M12 13v8",
  wallet:
    "M4 7a2 2 0 0 1 2-2h11v4 M4 7v10a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H6a2 2 0 0 1-2-2z M16.500 14h.01",
  gift: "M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M3 7h18v4H3z M12 7v14 M12 7C10.500 7 8 6.500 8 4.500S10.500 2.500 12 7z M12 7c1.500 0 4-.5 4-2.500S13.500 2.500 12 7z",
  userplus:
    "M15 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1 M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z M19 8v6 M16 11h6",
  play: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M10 8.500v7l6-3.500z",
  headset: "M4 13v-1a8 8 0 0 1 16 0v1 M4 13h3v6H5a1 1 0 0 1-1-1z M20 13h-3v6h2a1 1 0 0 0 1-1z",
  trace: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4 M8.500 11l2 2 3-3.500",
  sliders: "M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4",
  logout: "M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4 M9 16l-4-4 4-4 M5 12h10",
  chevron: "M6 9l6 6 6-6",
  menu: "M4 7h16 M4 12h16 M4 17h16",
  close: "M6 6l12 12 M18 6L6 18",
};

export default function MenuIcon({ name, className = "w-4 h-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={PATHS[name] || PATHS.home} />
    </svg>
  );
}
