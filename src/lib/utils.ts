import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** First given name for greetings: skips honorifics such as "Dr." or "Prof.". */
export function firstName(name: string | null | undefined) {
  return name?.split(/\s+/).find((w) => !/^(dr|prof|mr|mrs|ms|mx)\.?$/i.test(w));
}
