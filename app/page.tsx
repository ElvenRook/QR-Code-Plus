import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  Megaphone,
  Minus,
  Package,
  PencilLine,
  Plus,
  Printer,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Star,
  Ticket,
  UtensilsCrossed,
} from "lucide-react";
import { AnalyticsPreview } from "@/components/landing/analytics-preview";
import { LiveGenerator } from "@/components/landing/live-generator";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { eyebrowClass } from "@/components/ui/styles";
import { getSiteUrl, SITE_DESCRIPTION, SITE_LOCALE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const STEPS = [
  {
    number: "01",
    title: "Create",
    icon: PencilLine,
    text: "Name your code, paste a destination and pick a design. We generate the short link automatically — no technical setup.",
  },
  {
    number: "02",
    title: "Print",
    icon: Printer,
    text: "Download a 1024 px PNG or scalable SVG. It encodes only your short link, so the printed code never has to change.",
  },
  {
    number: "03",
    title: "Update",
    icon: RefreshCw,
    text: "New menu, new offer, new page? Change the destination from your workspace in seconds. The printed code stays exactly the same.",
  },
  {
    number: "04",
    title: "Measure",
    icon: ScanLine,
    text: "Every genuine scan is counted with device type and country. No raw IP addresses, no cookies, no personal profiles.",
  },
];

const USE_CASES = [
  {
    icon: UtensilsCrossed,
    title: "Restaurants & cafés",
    text: "Table menus change with the seasons. Keep one code on every table and swap the menu link whenever the kitchen does.",
  },
  {
    icon: Package,
    title: "Retail & packaging",
    text: "Point packaging at a current promotion or how-to video. When the campaign ends, redirect the same print run somewhere new.",
  },
  {
    icon: Ticket,
    title: "Events & venues",
    text: "Posters and badges can carry one code that adapts: schedule, map, feedback form or next year's tickets.",
  },
  {
    icon: Star,
    title: "Reviews & feedback",
    text: "Send happy customers to your review page, or switch the destination if your preferred platform changes.",
  },
  {
    icon: Building2,
    title: "Property & signage",
    text: "Window displays and yard signs outlive listings. Update the listing link without ordering new signage.",
  },
  {
    icon: Megaphone,
    title: "Print campaigns",
    text: "Brochures, flyers and direct mail suddenly become measurable — and can be retargeted after they're delivered.",
  },
];

const PLANS = [
  {
    name: "Free",
    price: "£0",
    cadence: "forever",
    summary: "Everything QR Studio does today, for free.",
    available: true,
    features: [
      "Up to 250 QR codes",
      "Unlimited destination changes",
      "1024 px PNG & vector SVG downloads",
      "Presets and custom colours with contrast checks",
      "Scan analytics: today, this week, 7-day trend",
      "Device and country breakdowns",
    ],
    cta: "Start free",
  },
  {
    name: "Studio",
    price: "£12",
    cadence: "per month",
    summary: "For teams and agencies managing many codes.",
    available: false,
    features: [
      "Team workspaces and roles",
      "Branded QR domains",
      "Scheduled destination changes",
      "CSV export and API access",
      "Longer analytics history",
    ],
    cta: "Coming soon",
  },
  {
    name: "Business",
    price: "£49",
    cadence: "per month",
    summary: "For high-volume print and multi-location brands.",
    available: false,
    features: [
      "Everything in Studio",
      "Bulk creation and batch printing",
      "Custom scan data retention controls",
      "Priority support",
    ],
    cta: "Coming soon",
  },
];

const FAQS = [
  {
    question: "What is a dynamic QR code?",
    answer:
      "A dynamic QR code doesn't store your web address directly. Instead, the pattern points to a short link that QR Studio manages for you, and that short link forwards visitors to whatever destination you've saved. You can change the destination from your dashboard at any time, and every printed copy keeps working.",
  },
  {
    question: "Do I ever need to reprint my code?",
    answer:
      "Not when the destination changes — that's the whole point. You would only reprint if you change the design (for example the colours or the name is not printed on the code), or if you delete the QR code altogether. The short link embedded in the pattern never changes.",
  },
  {
    question: "Can I change the colours after I've printed it?",
    answer:
      "Changing colours changes the pattern itself, so the code you already printed would no longer match. In the editor we warn you before a design change and ask you to confirm. For everyday updates — new page, new menu, new campaign — only change the destination.",
  },
  {
    question: "What happens if I pause or delete a QR code?",
    answer:
      "Paused and deleted codes stop sending people to your destination. Anyone who scans the printed code lands on a clear, friendly page explaining that the code isn't available. You can resume a paused code at any time; deleting is permanent and also removes its scan history.",
  },
  {
    question: "Do you track personal data from the people who scan?",
    answer:
      "No. We never store raw IP addresses and we don't set analytics cookies. For each genuine scan we keep the time, a broad device type (Mobile, Tablet, Desktop or Unknown), a country code when your hosting edge provides one, and the referring page if the browser sends it. IP addresses are only used transiently in memory to rate-limit and de-duplicate scans.",
  },
  {
    question: "Can I download and print the QR code anywhere?",
    answer:
      "Yes. Download a 1024 × 1024 PNG for everyday printing or an SVG vector for professional print work. Every export uses your saved colours, a built-in quiet zone and error correction designed to scan reliably. Always test a printed proof with a phone before a large print run.",
  },
  {
    question: "Is the generator on this page free?",
    answer:
      "Yes. The live generator creates a static QR code right in your browser — nothing is uploaded and no account is needed. Saving codes, changing destinations later and seeing scan analytics require a free account.",
  },
  {
    question: "How accurate is the country data?",
    answer:
      "Country is taken from trusted edge headers supplied by the hosting platform (for example Vercel or Cloudflare). It is a broad, privacy-friendly approximation and can be unknown on some networks or local setups.",
  },
];

/** Structured data for search engines, built from the same copy shown on the page. */
function buildStructuredData(siteUrl: string) {
  const organizationId = `${siteUrl}/#organization`;
  const websiteId = `${siteUrl}/#website`;
  const appId = `${siteUrl}/#app`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: SITE_NAME,
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/apple-icon.png`,
          width: 180,
          height: 180,
        },
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: siteUrl,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: SITE_LOCALE,
        publisher: { "@id": organizationId },
      },
      {
        "@type": "WebApplication",
        "@id": appId,
        name: SITE_NAME,
        url: `${siteUrl}/`,
        description: SITE_DESCRIPTION,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Any modern web browser",
        browserRequirements: "Requires JavaScript",
        inLanguage: SITE_LOCALE,
        isPartOf: { "@id": websiteId },
        publisher: { "@id": organizationId },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "GBP",
          description:
            "Free plan: up to 250 dynamic QR codes, unlimited destination changes, PNG and SVG downloads, and scan analytics.",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${siteUrl}/#faq`,
        isPartOf: { "@id": websiteId },
        mainEntity: FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer },
        })),
      },
    ],
  };
}

export default async function HomePage() {
  const siteUrl = getSiteUrl();
  // Reuse the per-request CSP nonce so the JSON-LD block is allowed by our policy.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const structuredData = JSON.stringify(buildStructuredData(siteUrl)).replace(/</g, "\\u003c");

  return (
    <div className="min-h-dvh bg-paper">
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: structuredData }}
      />
      <SiteHeader />

      <main id="main">
        {/* Hero + live generator */}
        <section className="relative overflow-hidden border-b border-line">
          <div
            aria-hidden="true"
            className="grid-paper pointer-events-none absolute inset-0 opacity-80"
            style={{
              maskImage: "linear-gradient(to bottom, black, transparent 82%)",
              WebkitMaskImage: "linear-gradient(to bottom, black, transparent 82%)",
            }}
          />
          <div className="shell relative grid gap-12 py-12 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:py-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                Dynamic QR codes for real-world print
              </p>
              <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.035em] text-ink sm:text-6xl xl:text-[4.25rem]">
                Print once.
                <br />
                <span className="font-serif font-normal italic tracking-[-0.01em] text-ink-soft">
                  Change anything.
                </span>
                <br />
                Measure every scan.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
                One QR code on your table, packaging or poster can point anywhere — today and next
                month. Update the destination in seconds without reprinting a thing, and see every
                scan without collecting personal data.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/login?mode=signup"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-ink px-6 text-[15px] font-medium text-paper transition-colors hover:bg-ink-soft"
                >
                  Create your first QR code
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <a
                  href="#generator"
                  className="inline-flex h-12 items-center justify-center rounded-xl border border-line-strong bg-surface px-6 text-[15px] font-medium text-ink transition-colors hover:bg-paper"
                >
                  Try the live generator
                </a>
              </div>
              <ul className="mt-8 flex flex-col gap-2.5 text-sm text-ink-soft sm:flex-row sm:flex-wrap sm:gap-x-6">
                {[
                  "Change destinations anytime",
                  "PNG & SVG downloads",
                  "No raw IP addresses stored",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check size={16} className="shrink-0 text-ok" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <LiveGenerator />
          </div>
        </section>

        {/* Dynamic vs static */}
        <section id="dynamic-vs-static" className="scroll-mt-20 border-b border-line py-16 sm:py-24">
          <div className="shell">
            <div className="max-w-2xl">
              <p className={eyebrowClass}>Two kinds of QR code</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Static prints a link. Dynamic prints a promise.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted">
                Both scan the same way with any phone camera. The difference only shows up when
                something changes — and with print, something always changes.
              </p>
            </div>

            <div className="mt-10 grid gap-4 lg:grid-cols-2">
              <article className="rounded-card border border-line bg-surface p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                      Static QR code
                    </p>
                    <h3 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
                      The destination is baked in
                    </h3>
                  </div>
                  <span className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-ink-soft">
                    Fixed forever
                  </span>
                </div>

                <div className="mt-6 rounded-2xl border border-line bg-paper p-4">
                  <p className="text-xs font-medium text-muted">The pattern encodes</p>
                  <p className="mt-2 break-all rounded-lg border border-line bg-surface px-3 py-2.5 font-mono text-[13px] text-ink">
                    https://yourbusiness.com/spring-menu
                  </p>
                </div>

                <ul className="mt-6 space-y-3 text-sm leading-6 text-ink-soft">
                  <li className="flex gap-2.5">
                    <Minus size={16} className="mt-1 shrink-0 text-danger" aria-hidden="true" />
                    Need a new page? You reprint every poster, sticker and table card.
                  </li>
                  <li className="flex gap-2.5">
                    <Minus size={16} className="mt-1 shrink-0 text-danger" aria-hidden="true" />
                    No idea how many people scanned it, or on what.
                  </li>
                  <li className="flex gap-2.5">
                    <Minus size={16} className="mt-1 shrink-0 text-danger" aria-hidden="true" />
                    Every campaign starts a brand-new print run.
                  </li>
                </ul>
              </article>

              <article className="relative rounded-card border-2 border-ink bg-surface p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                      Dynamic QR code
                    </p>
                    <h3 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
                      The destination lives on our server
                    </h3>
                  </div>
                  <span className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-paper">
                    What QR Studio makes
                  </span>
                </div>

                <div className="mt-6 rounded-2xl border border-line bg-paper p-4">
                  <p className="text-xs font-medium text-muted">The pattern encodes</p>
                  <p className="mt-2 break-all rounded-lg border border-line bg-surface px-3 py-2.5 font-mono text-[13px] text-ink">
                    qr-studio.app/r/k7F2xQ
                  </p>
                  <div className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
                    <ArrowRight size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                    <span>
                      On every scan, our redirect engine sends people to the destination saved in
                      your workspace right now — for example{" "}
                      <span className="break-all font-medium text-ink-soft">
                        yourbusiness.com/winter-menu
                      </span>
                      .
                    </span>
                  </div>
                </div>

                <ul className="mt-6 space-y-3 text-sm leading-6 text-ink-soft">
                  <li className="flex gap-2.5">
                    <Check size={16} className="mt-1 shrink-0 text-ok" aria-hidden="true" />
                    Change the destination as often as you like — the printed code never moves.
                  </li>
                  <li className="flex gap-2.5">
                    <Check size={16} className="mt-1 shrink-0 text-ok" aria-hidden="true" />
                    One print run works for every season, menu and campaign.
                  </li>
                  <li className="flex gap-2.5">
                    <Check size={16} className="mt-1 shrink-0 text-ok" aria-hidden="true" />
                    See scans, device types and countries in your workspace.
                  </li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* How it works — dark band */}
        <section id="how-it-works" className="on-night scroll-mt-20 bg-night text-paper">
          <div className="shell py-16 sm:py-24">
            <div className="grid-night pointer-events-none rounded-card p-0">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-bright">
                  How it works
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                  Create, print, update, measure.
                </h2>
                <p className="mt-4 text-base leading-7 text-night-muted">
                  Four small steps. The first two take a few minutes; the last two keep paying off
                  for as long as your code is out in the world.
                </p>
              </div>
            </div>

            <ol className="mt-12 grid gap-px overflow-hidden rounded-card border border-night-line bg-night-line sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <li key={step.number} className="bg-night-soft p-6">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-medium text-accent-bright">
                        {step.number}
                      </span>
                      <Icon size={20} className="text-night-muted" aria-hidden="true" />
                    </div>
                    <h3 className="mt-8 text-xl font-semibold tracking-tight">{step.title}</h3>
                    <p className="mt-2.5 text-sm leading-6 text-night-muted">{step.text}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* Use cases */}
        <section id="use-cases" className="scroll-mt-20 border-b border-line py-16 sm:py-24">
          <div className="shell">
            <div className="max-w-2xl">
              <p className={eyebrowClass}>Where it earns its keep</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Anywhere you print, you can now update.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted">
                If it has a QR code on it, it can point somewhere better next month.
              </p>
            </div>

            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {USE_CASES.map((useCase) => {
                const Icon = useCase.icon;
                return (
                  <li key={useCase.title} className="rounded-card border border-line bg-surface p-6">
                    <span className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-paper text-ink">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <h3 className="mt-5 text-lg font-semibold tracking-tight text-ink">
                      {useCase.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted">{useCase.text}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Analytics preview */}
        <section id="analytics" className="scroll-mt-20 border-b border-line py-16 sm:py-24">
          <div className="shell grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-14">
            <div>
              <p className={eyebrowClass}>Analytics</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Numbers you&apos;ll actually use.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted">
                Open any QR code&apos;s analytics drawer and get a clear answer to the questions
                that matter: is this working, when, and on what?
              </p>
              <ul className="mt-6 space-y-3 text-sm leading-6 text-ink-soft">
                {[
                  "Total scans, scans today and scans this week",
                  "A simple seven-day trend, with no dashboard clutter",
                  "Device breakdown: mobile, desktop, tablet",
                  "Top countries from trusted edge headers where available",
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <Check size={16} className="mt-1 shrink-0 text-ok" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
                <ShieldCheck size={20} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
                <p className="text-sm leading-6 text-ink-soft">
                  <span className="font-semibold text-ink">Private by design.</span> No raw IP
                  addresses are stored, no analytics cookies are set, and bot and link-preview
                  traffic is filtered out so your numbers stay honest.
                </p>
              </div>
            </div>
            <AnalyticsPreview />
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 border-b border-line bg-paper-deep/50 py-16 sm:py-24">
          <div className="shell">
            <div className="max-w-2xl">
              <p className={eyebrowClass}>Pricing</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Start free. Upgrade when your print does.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted">
                Everything QR Studio can do today is on the Free plan. Paid tiers are planned for
                teams and high-volume print — they are not on sale yet.
              </p>
            </div>

            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              {PLANS.map((plan) => (
                <article
                  key={plan.name}
                  className={`flex flex-col rounded-card border bg-surface p-6 sm:p-7 ${
                    plan.available ? "border-2 border-ink shadow-card" : "border-line"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold tracking-tight text-ink">{plan.name}</h3>
                    {plan.available ? (
                      <span className="rounded-full bg-ok-soft px-2.5 py-1 text-[11px] font-semibold text-ok">
                        Available now
                      </span>
                    ) : (
                      <span className="rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-semibold text-muted">
                        Planned
                      </span>
                    )}
                  </div>
                  <div className="mt-5 flex items-baseline gap-1.5">
                    <span className="text-4xl font-semibold tracking-tight text-ink">{plan.price}</span>
                    <span className="text-sm text-muted">{plan.cadence}</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-muted">{plan.summary}</p>

                  <ul className="mt-6 flex-1 space-y-3 text-sm leading-5 text-ink-soft">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex gap-2.5">
                        <Check
                          size={16}
                          className={`mt-0.5 shrink-0 ${plan.available ? "text-ok" : "text-muted"}`}
                          aria-hidden="true"
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-7">
                    {plan.available ? (
                      <Link
                        href="/login?mode=signup"
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-paper transition-colors hover:bg-ink-soft"
                      >
                        {plan.cta}
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line bg-paper px-4 text-sm font-medium text-muted opacity-80"
                      >
                        {plan.cta}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <p className="mt-5 text-sm text-muted">
              Paid plans are not on sale yet — nothing here charges a card. Free accounts never
              expire.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-b border-line py-16 sm:py-24">
          <div className="shell grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
            <div>
              <p className={eyebrowClass}>FAQ</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Straight answers.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted">
                Still unsure about something? The live generator above is the fastest way to see how
                it works — no account needed.
              </p>
            </div>

            <div className="divide-y divide-line rounded-card border border-line bg-surface">
              {FAQS.map((faq) => (
                <details key={faq.question} className="group">
                  <summary className="flex items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-medium text-ink transition-colors hover:bg-paper sm:px-6 sm:py-5">
                    <span>{faq.question}</span>
                    <Plus
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-45"
                    />
                  </summary>
                  <p className="px-5 pb-5 text-sm leading-7 text-muted sm:px-6">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-16 sm:py-20">
          <div className="shell">
            <div className="on-night relative overflow-hidden rounded-[26px] bg-night px-6 py-12 text-paper sm:px-10 sm:py-14 lg:px-14">
              <div aria-hidden="true" className="grid-night pointer-events-none absolute inset-0 opacity-70" />
              <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-bright">
                    Print once. Change anything.
                  </p>
                  <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                    Your next QR code doesn&apos;t have to be permanent.
                  </h2>
                  <p className="mt-3 text-base leading-7 text-night-muted">
                    Create a free account, design your first code in under a minute, and never
                    reprint it for a changed link again.
                  </p>
                </div>
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row lg:flex-col xl:flex-row">
                  <Link
                    href="/login?mode=signup"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-paper px-6 text-[15px] font-medium text-ink transition-colors hover:bg-white"
                  >
                    Create your first QR code
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-12 items-center justify-center rounded-xl border border-white/20 px-6 text-[15px] font-medium text-paper transition-colors hover:bg-white/10"
                  >
                    Sign in
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
