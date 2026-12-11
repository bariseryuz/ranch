import { useEffect, useRef, useState } from 'react';
import './FilmIntro.css';

const filmSrc = `${import.meta.env.BASE_URL}film/briggs-brothers-ranch.mp4`;
const filmPoster = `${import.meta.env.BASE_URL}film/briggs-brothers-ranch.jpg`;

export default function FilmIntro() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(true);
  const [needsSound, setNeedsSound] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const video = videoRef.current;
    if (video) {
      video.muted = false;
      const start = video.play();
      if (start) {
        start.catch(() => {
          video.muted = true;
          setNeedsSound(true);
          void video.play().catch(() => undefined);
        });
      }
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const close = () => {
    const video = videoRef.current;
    if (video) {
      video.pause();
    }
    setOpen(false);
  };

  const turnSoundOn = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    setNeedsSound(false);
    void video.play().catch(() => undefined);
  };

  if (!open) return null;

  return (
    <div className="film-intro" role="dialog" aria-modal="true" aria-label="Briggs Brothers Ranch film">
      <button type="button" className="film-intro__close" onClick={close} aria-label="Skip film">
        ×
      </button>
      <div className="film-intro__frame">
        <video
          ref={videoRef}
          className="film-intro__video"
          src={filmSrc}
          poster={filmPoster}
          autoPlay
          playsInline
          controls
          onEnded={close}
        />
        {needsSound ? (
          <button type="button" className="film-intro__sound" onClick={turnSoundOn}>
            Turn sound on
          </button>
        ) : null}
      </div>
    </div>
  );
}
