import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const ARROW_STEP_PX = 56;

/**
 * Scrollable invoice/document preview viewport.
 * Keeps scaled layout dimensions synchronized with CSS transform: scale(zoom)
 * so scrollbars match visible content, and focuses on click for Arrow/PageUp/Down keys.
 */
export default function PreviewViewport({
  zoom = 1,
  containerRef: externalContainerRef,
  contentRef: externalContentRef,
  className = '',
  paddingClassName = 'p-4 sm:p-6',
  children,
}) {
  const internalContainerRef = useRef(null);
  const internalContentRef = useRef(null);
  const scrollBoxRef = externalContainerRef || internalContainerRef;
  const sheetStageRef = externalContentRef || internalContentRef;

  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });

  const measure = useCallback(() => {
    const el = sheetStageRef.current;
    if (!el) return;
    const width = el.offsetWidth || el.scrollWidth;
    const height = el.offsetHeight || el.scrollHeight;
    setNaturalSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, [sheetStageRef]);

  useLayoutEffect(() => {
    measure();
  }, [measure, children, zoom]);

  useEffect(() => {
    const el = sheetStageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => measure());
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, sheetStageRef]);

  const handleMouseDown = (e) => {
    const tag = e.target?.tagName;
    if (tag && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A'].includes(tag)) return;
    scrollBoxRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (e) => {
    const box = scrollBoxRef.current;
    if (!box) return;
    const tag = e.target?.tagName;
    if (tag && ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) return;

    const pageStep = Math.max(120, Math.round(box.clientHeight * 0.85));
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        box.scrollTop += ARROW_STEP_PX;
        break;
      case 'ArrowUp':
        e.preventDefault();
        box.scrollTop -= ARROW_STEP_PX;
        break;
      case 'ArrowRight':
        e.preventDefault();
        box.scrollLeft += ARROW_STEP_PX;
        break;
      case 'ArrowLeft':
        e.preventDefault();
        box.scrollLeft -= ARROW_STEP_PX;
        break;
      case 'PageDown':
        e.preventDefault();
        box.scrollTop += pageStep;
        break;
      case 'PageUp':
        e.preventDefault();
        box.scrollTop -= pageStep;
        break;
      case 'Home':
        if (e.ctrlKey || !e.shiftKey) {
          e.preventDefault();
          box.scrollTop = 0;
        }
        break;
      case 'End':
        if (e.ctrlKey || !e.shiftKey) {
          e.preventDefault();
          box.scrollTop = box.scrollHeight;
        }
        break;
      case ' ':
        e.preventDefault();
        box.scrollTop += e.shiftKey ? -pageStep : pageStep;
        break;
      default:
        break;
    }
  };

  const hasSize = naturalSize.width > 0 && naturalSize.height > 0;
  const scaledWidth = hasSize ? Math.ceil(naturalSize.width * zoom) : undefined;
  const scaledHeight = hasSize ? Math.ceil(naturalSize.height * zoom) : undefined;

  return (
    <div
      ref={scrollBoxRef}
      tabIndex={0}
      role="region"
      aria-label="Invoice Preview Scroll Area"
      onMouseDown={handleMouseDown}
      onKeyDown={handleKeyDown}
      className={`flex-1 min-h-0 min-w-0 overflow-auto studio-pane-scroll print-scroll-reset outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:ring-inset ${paddingClassName} ${className}`}
    >
      <div
        className="mx-auto relative print-reset-size"
        style={
          hasSize
            ? {
                width: `${scaledWidth}px`,
                height: `${scaledHeight}px`,
              }
            : undefined
        }
      >
        <div
          ref={sheetStageRef}
          className="print-reset-transform space-y-6 w-max"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
