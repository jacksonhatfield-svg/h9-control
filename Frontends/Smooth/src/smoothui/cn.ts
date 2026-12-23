import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// H9: our own shadows have to replace the components' defaults, not join them.
const merge = extendTailwindMerge({
  extend: { theme: { shadow: ["panel", "pearl", "key", "key-down", "well", "plate", "disc", "key-small", "key-small-down", "key-flat"] } },
});

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}
