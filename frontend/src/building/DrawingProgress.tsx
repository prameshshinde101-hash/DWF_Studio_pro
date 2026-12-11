import { useLayoutEffect } from 'react';

declare function updateDrawingProgress(stage: number, message: string): void;

export function DrawingProgress({stage, message}: {stage: number; message: string}) {
  useLayoutEffect(() => {
    const video = document.querySelector<HTMLVideoElement>('#progressVideo');
    document.documentElement.classList.add('drawing-loading');
    updateDrawingProgress(stage, message);
    if (video) {
      video.playbackRate = 2;
      void video.play().catch(() => {});
    }
    return () => {
      document.documentElement.classList.remove('drawing-loading');
      video?.pause();
    };
  }, [stage, message]);
  return null;
}
