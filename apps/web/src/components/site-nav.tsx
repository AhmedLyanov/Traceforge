import Link from "next/link";

const links = [
  { href: "/traces", label: "Traces" },
  { href: "/services", label: "Services" },
  { href: "/errors", label: "Errors" },
];

export default function SiteNav() {
  return (
    <nav
      aria-label="Main navigation"
      className="border-b border-slate-800 bg-[#0b0f14] px-5 sm:px-8"
    >
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between">
        <Link
          href="/traces"
          className="font-semibold tracking-tight text-white"
        >
          Traceforge
        </Link>

        <div className="flex items-center gap-1">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="rounded-md px-3 py-2 text-sm text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
