import type { ClerkProvider } from "@clerk/nextjs";

type Props = React.ComponentProps<typeof ClerkProvider>;

/** Marginalia theme for every Clerk component: flat ink buttons, hairline borders, Instrument Serif headings. */
export const clerkAppearance: NonNullable<Props["appearance"]> = {
  variables: {
    colorPrimary: "#1d1a16",
    colorBackground: "#fdfbf6",
    colorForeground: "#1d1a16",
    colorMutedForeground: "#5c564d",
    colorInput: "#fdfbf6",
    colorInputForeground: "#1d1a16",
    colorNeutral: "#1d1a16",
    colorDanger: "#b8321b",
    colorSuccess: "#325d40",
    colorRing: "#c6432a",
    borderRadius: "0.5rem",
    fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
  },
  elements: {
    cardBox: "!shadow-none !border !border-rule !rounded-xl",
    card: "!shadow-none",
    headerTitle: "!font-display !font-normal !text-3xl !tracking-tight",
    headerSubtitle: "!text-ink-soft",
    formButtonPrimary: "!bg-ink !text-paper !shadow-none !bg-none hover:!bg-ink/90 !normal-case !font-medium",
    formFieldInput: "!shadow-none !border-rule focus:!border-ink",
    socialButtonsBlockButton: "!shadow-none !border-rule hover:!bg-paper-deep",
    footerActionLink: "!text-vermilion hover:!text-vermilion/80",
    footer: "!bg-none",
    userButtonPopoverCard: "!shadow-none !border !border-rule !rounded-xl",
    userButtonPopoverActionButton: "hover:!bg-paper-deep",
    modalContent: "!rounded-xl",
    modalBackdrop: "!bg-ink/40",
  },
};

export const clerkLocalization: NonNullable<Props["localization"]> = {
  signIn: { start: { title: "Sign in to Marginalia", subtitle: "Welcome back. Pick up where you left off." } },
  signUp: { start: { title: "Create your Marginalia account", subtitle: "Free for instructors and students." } },
};
