import { LOGO } from '@/lib/site';

// Width available for each line of text.
const LINE_WIDTH = 304;

// Dark square with the studio initials and a caption, both taken from src/lib/site.ts.
// Lines long enough to fill the width are fitted to it, whatever the letters and the font.
export const StudioLogo = (props: React.SVGProps<SVGSVGElement>) => {
  const initialsCount = Array.from(LOGO.initials).length;
  const captionCount = Array.from(LOGO.caption).length;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 362 362" fill="#d4d5d8" {...props}>
      <rect fill="#36393e" width="362" height="362" />
      <text
        fontFamily="Lato-Black, Lato"
        fontWeight={800}
        fontSize={138.17 * Math.min(1, 3 / initialsCount)}
        transform="translate(29 130.71)"
        textLength={initialsCount >= 3 ? LINE_WIDTH : undefined}
        lengthAdjust="spacingAndGlyphs"
      >
        {LOGO.initials}
      </text>
      <text
        fontFamily="Lato-Regular, Lato"
        fontSize={84.78 * Math.min(1, 6 / captionCount)}
        letterSpacing="-0.01em"
        transform="translate(29 208.17)"
        textLength={captionCount > 6 ? LINE_WIDTH : undefined}
        lengthAdjust="spacingAndGlyphs"
      >
        {LOGO.caption}
      </text>
    </svg>
  );
};
