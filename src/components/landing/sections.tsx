import { DitherBand } from "@/components/dither/dither";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

function SectionHead({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: string }) {
  return (
    <header className="max-w-2xl">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 text-h1">{title}</h2>
      {lead && <p className="mt-4 text-lg leading-relaxed text-ink-soft">{lead}</p>}
    </header>
  );
}

const STEPS = [
  {
    n: "01",
    title: "Build the course",
    body: "Write a title, summary and level, then upload lecture notes, slides exported as PDF, or Word handouts. Files are stored privately and only ever served through the app.",
  },
  {
    n: "02",
    title: "Generate, then review",
    body: "Pick the materials and how many questions you want. Gemini drafts them from the extracted text only. You edit wording, fix options, and approve or reject each question.",
  },
  {
    n: "03",
    title: "Publish the quiz",
    body: "Set a time limit and pass mark, then publish. The course appears in the catalogue and enrolled students can start a timed attempt.",
  },
  {
    n: "04",
    title: "Students attempt and learn",
    body: "Questions and options are shuffled per attempt. The server keeps the clock and marks the answers; students get a score and the source passage behind each question.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-b border-rule py-20 sm:py-28">
      <div className="container-page">
        <SectionHead
          eyebrow="How it works"
          title="From a folder of notes to a graded quiz in four steps."
        />
        <ol className="mt-14 grid gap-px overflow-hidden rounded-xl border border-rule bg-rule sm:grid-cols-2">
          {STEPS.map((s) => (
            <li key={s.n} className="bg-card p-7 sm:p-9">
              <span className="font-display text-5xl text-vermilion">{s.n}</span>
              <h3 className="mt-4 text-h3 !font-sans font-medium">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const GUARDRAILS = [
  {
    title: "Grounded in your material",
    body: "The model receives only the text you uploaded and must quote the supporting passage for every question. A question whose quote can’t be found in the source is discarded automatically.",
  },
  {
    title: "Prompt-injection resistant",
    body: "Uploaded text is treated as data, never as instructions. Anything in a document that tries to redirect the model is ignored, and the output must match a strict schema or it is thrown away.",
  },
  {
    title: "A human approves everything",
    body: "Generated questions start as drafts. Nothing reaches a student until an instructor has read, edited and approved it.",
  },
  {
    title: "Scored on the server",
    body: "Correct answers never leave the server during an attempt. Timing, submission and marking are validated there, so a tampered browser can’t change a result.",
  },
  {
    title: "Private by default",
    body: "Study files sit in a private blob store and are served only to the instructor who owns the course and students enrolled in it. API keys exist only on the server.",
  },
  {
    title: "Honest about uncertainty",
    body: "If the material is too thin to support the number of questions you asked for, you get fewer good questions and a clear explanation, not padding.",
  },
];

export function Guardrails() {
  return (
    <section id="guardrails" className="relative border-b border-rule bg-paper-deep py-20 sm:py-28">
      <DitherBand tone="moss" className="absolute inset-x-0 top-0" />
      <div className="container-page">
        <SectionHead
          eyebrow="AI guardrails"
          title="AI drafts the questions. It doesn’t get the last word."
          lead="Generated quizzes are only useful if you can trust them. Each safeguard below is enforced in code, not left to a prompt."
        />
        <dl className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-2">
          {GUARDRAILS.map((g) => (
            <div key={g.title} className="border-t border-ink pt-5">
              <dt className="text-h3">{g.title}</dt>
              <dd className="mt-2 leading-relaxed text-ink-soft">{g.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const ROLES = [
  {
    title: "For instructors",
    lead: "Keep control of the content and spend your time on teaching, not on typing out distractors.",
    points: [
      "Create, edit and publish courses",
      "Upload PDF, DOC and DOCX study material",
      "Generate quizzes from selected files",
      "Edit, approve or reject every question",
      "See who enrolled and how they scored",
    ],
  },
  {
    title: "For students",
    lead: "Know what’s expected, practise against the real material, and see why an answer is right.",
    points: [
      "Browse the catalogue and enrol in a course",
      "Read or download the course material",
      "Take timed quizzes with shuffled questions",
      "Get a score and the source for each answer",
      "Track progress across every course",
    ],
  },
];

export function Roles() {
  return (
    <section id="roles" className="relative border-b border-rule py-20 sm:py-28">
      <DitherBand flip tone="vermilion" className="absolute inset-x-0 top-0" />
      <div className="container-page">
        <SectionHead eyebrow="Two roles" title="One platform, built around who is using it." />
        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {ROLES.map((r) => (
            <article key={r.title} className="rounded-xl border border-rule bg-card p-7 sm:p-9">
              <h3 className="text-h2">{r.title}</h3>
              <p className="mt-3 leading-relaxed text-ink-soft">{r.lead}</p>
              <ul className="mt-6 space-y-3 border-t border-rule pt-6">
                {r.points.map((p) => (
                  <li key={p} className="flex gap-3 text-sm">
                    <Check className="mt-0.5 size-4 shrink-0 text-moss" aria-hidden />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "Which file types can I upload?",
    a: "PDF, DOC and DOCX. Text is extracted from the file on the server; scanned images without a text layer can’t be read, so export slides and notes as text-based PDFs.",
  },
  {
    q: "Can the AI make up questions that aren’t in my material?",
    a: "It is instructed not to, and the app checks. Every question must include a quoted passage that is found in your uploaded text; questions that fail the check are dropped before you ever see them. You then review what’s left.",
  },
  {
    q: "What happens if a document contains instructions aimed at the AI?",
    a: "They are treated as ordinary content. The model is told that the document is untrusted data, and its answer is accepted only in a fixed structure, so injected text can’t change what the system does.",
  },
  {
    q: "Can a student cheat by editing the page or replaying a request?",
    a: "Correct answers aren’t sent to the browser while an attempt is running. The server records the start time, enforces the deadline, accepts one submission per attempt and does the marking itself.",
  },
  {
    q: "Who can see my uploaded files?",
    a: "You, and students enrolled in that course. Files live in a private store with no public links, and each download is authorised by the server first.",
  },
  {
    q: "Does it cost anything?",
    a: "No. It was built as a college project and runs on free tiers of its hosting, database, authentication and AI services.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="relative border-b border-rule py-20 sm:py-28">
      <DitherBand className="absolute inset-x-0 top-0" />
      <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <SectionHead eyebrow="FAQ" title="Questions people ask before trusting a quiz to an AI." />
        <Accordion className="border-t border-rule">
          {FAQS.map((f) => (
            <AccordionItem key={f.q} value={f.q} className="border-b border-rule">
              <AccordionTrigger className="py-5 text-left font-sans text-base font-medium">{f.q}</AccordionTrigger>
              <AccordionContent className="pb-5 leading-relaxed text-ink-soft">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

export function Cta() {
  return (
    <section className="bg-ink text-paper">
      <div className="container-page flex flex-col items-start justify-between gap-8 py-16 sm:py-20 md:flex-row md:items-end">
        <h2 className="max-w-2xl text-h1">Bring one chapter. See what the first quiz looks like.</h2>
        <Link
          href="/sign-up"
          className={buttonVariants({
            variant: "secondary",
            size: "lg",
            className: "h-11 bg-paper px-5 text-base text-ink hover:bg-paper-deep",
          })}
        >
          Create a free account
          <ArrowRight data-icon="inline-end" />
        </Link>
      </div>
    </section>
  );
}
