import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// H9: our own shadows have to replace the components' defaults, not join them.
const merge = extendTailwindMerge({
  extend: { theme: { shadow: ["panel", "pearl", "key", "key-down", "well"] } },
});

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}
