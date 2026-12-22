import type { SVGProps } from "react";

const Glyph = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24" {...props} />
);

export const PlayGlyph = (props: SVGProps<SVGSVGElement>) => (
  <Glyph {...props}>
    <path d="M7 4.6c0-.8.9-1.3 1.6-.9l11.6 7.4c.6.4.6 1.4 0 1.8L8.600 20.300c-.7.4-1.600-.1-1.600-.9Z" />
  </Glyph>
);
export const PauseGlyph = (props: SVGProps<SVGSVGElement>) => (
  <Glyph {...props}>
    <rect height="16" rx="1" width="4.200" x="5.800" y="4" />
    <rect height="16" rx="1" width="4.200" x="14" y="4" />
  </Glyph>
);
export const NextGlyph = (props: SVGProps<SVGSVGElement>) => (
  <Glyph {...props}>
    <path d="M2 6.300c0-.7.8-1.100 1.300-.7l7.900 5.700c.5.3.5 1.100 0 1.400l-7.900 5.700c-.5.4-1.300 0-1.300-.7Z" />
    <path d="M12 6.300c0-.7.8-1.100 1.300-.7l7.900 5.700c.5.3.5 1.100 0 1.400l-7.900 5.700c-.5.4-1.300 0-1.300-.7Z" />
  </Glyph>
);
export const PreviousGlyph = ({ className, ...props }: SVGProps<SVGSVGElement>) => (
  <NextGlyph className={`${className ?? ""} -scale-x-100`} {...props} />
);
/** The menu bar item: the H9 from the front. */
export const HeadphonesGlyph = (props: SVGProps<SVGSVGElement>) => (
  <Glyph {...props}>
    <path d="M4.500 15v-3a7.500 7.500 0 0 1 15 0v3" fill="none" stroke="currentColor" strokeWidth="1.500" />
    <rect height="7.500" rx="2" width="4" x="3.200" y="12.800" />
    <rect height="7.500" rx="2" width="4" x="16.800" y="12.800" />
  </Glyph>
);
