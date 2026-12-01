import atiLogoFull from '../../assets/ati-logo-full.svg';
import atiLogoFullInverse from '../../assets/ati-logo-full-inverse.svg';
import atiMark from '../../assets/ati-a-mark.svg';
import atiMarkInverse from '../../assets/ati-a-mark-inverse.svg';

// The ATI logo (or, with `mark`, the "A" alone) in both themes. An image cannot be recoloured, and these have several colours, so the
// inverse file (white where the normal one is dark ink) is shown in the dark theme and the normal one in the light theme. The full
// logo's inverse is the design library's; the "A" mark's is made the same way. Only one of the two is visible; the hidden one is marked
// decorative so a screen reader hears "ATI" once.
export function AtiLogo({ className, mark = false }: { className?: string; mark?: boolean }) {
  const light = mark ? atiMark : atiLogoFull;
  const dark = mark ? atiMarkInverse : atiLogoFullInverse;
  return (
    <>
      <img src={light} alt="ATI" className={`${className ?? ''} dark:hidden`} />
      <img src={dark} alt="" aria-hidden="true" className={`${className ?? ''} hidden dark:block`} />
    </>
  );
}
