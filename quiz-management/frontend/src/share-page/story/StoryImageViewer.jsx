import { useEffect, useState } from 'react';

export function getStoryImages(imageModules) {
  return Object.entries(imageModules)
    .map(([path, src]) => ({ name: path.split('/').pop(), src }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function shuffle(items, avoidSrc = '') {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result[0].src === avoidSrc) {
    [result[0], result[1]] = [result[1], result[0]];
  }
  return result;
}

export default function StoryImageViewer({ title, subtitle, imageFolder, images: allImages }) {
  const [images, setImages] = useState(() => shuffle(allImages));
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [seconds, setSeconds] = useState(20);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState('');
  const currentImage = images[index];

  const next = () => {
    if (index < images.length - 1) {
      setIndex(index + 1);
      return;
    }
    setImages(shuffle(allImages, currentImage?.src));
    setIndex(0);
  };

  const previous = () => {
    setIndex((current) => (current - 1 + images.length) % images.length);
  };

  useEffect(() => {
    if (!playing || images.length < 2) return undefined;
    const timer = window.setInterval(next, seconds * 1000);
    return () => window.clearInterval(timer);
  }, [playing, seconds, index, images]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLElement && (
        event.target.isContentEditable
        || ['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)
      )) return;
      if (event.key === 'ArrowRight') next();
      if (event.key === 'ArrowLeft') previous();
      if (event.key === ' ') {
        event.preventDefault();
        setPlaying((value) => !value);
      }
    };
    const onFullscreenChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [index, images]);

  const toggleFullscreen = async () => {
    setError('');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.querySelector('.story-viewer')?.requestFullscreen();
    } catch (requestError) {
      setError(`Could not change fullscreen mode: ${requestError.message}`);
    }
  };

  const reshuffle = () => {
    setImages(shuffle(allImages, currentImage?.src));
    setIndex(0);
  };

  if (allImages.length === 0) {
    return (
      <main className="story-viewer">
        <h1>{title}</h1>
        <p>No story images found. Add JPG, PNG, GIF, WebP or AVIF images to <code>{imageFolder}</code>, then rebuild the app.</p>
      </main>
    );
  }

  return (
    <main className="story-viewer">
      <header className="story-header">
        <div>
          <span className="story-eyebrow">STORY SLIDESHOW</span>
          <h1>{title}{subtitle && <> <span>{subtitle}</span></>}</h1>
        </div>
        <div className="story-tools">
          <label>
            Slide time
            <select value={seconds} onChange={(event) => setSeconds(Number(event.target.value))}>
              {[5, 8, 12, 15, 20].map((value) => <option key={value} value={value}>{value} sec</option>)}
            </select>
          </label>
          <button type="button" className="story-icon-button" onClick={reshuffle} aria-label="Shuffle stories" title="Shuffle stories">🔀</button>
          <button type="button" className="story-icon-button" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>⛶</button>
        </div>
      </header>

      <section className="story-stage" aria-label={`${title} slideshow`}>
        <div className="story-stage-scroll" onWheel={() => setPlaying(false)}>
          <img key={currentImage.src} src={currentImage.src} alt={`${title} page ${index + 1}`} />
        </div>
        <button type="button" className="story-arrow previous" onClick={previous} aria-label="Previous story page">‹</button>
        <button type="button" className="story-arrow next" onClick={next} aria-label="Next story page">›</button>
      </section>

      <footer className="story-footer">
        <div className="story-controls">
          <button type="button" className="story-play" onClick={() => setPlaying((value) => !value)}>
            {playing ? 'Pause slideshow' : 'Play slideshow'}
          </button>
          <span aria-live="polite">{index + 1} / {images.length}</span>
          <span className="story-hint">Scroll to read the full page · Use ← → to change page · Space to play/pause</span>
        </div>
        <div className="story-progress" role="progressbar" aria-label={`${title} slideshow progress`} aria-valuenow={index + 1} aria-valuemin="1" aria-valuemax={images.length}>
          <span style={{ width: `${((index + 1) / images.length) * 100}%` }} />
        </div>
      </footer>
      {error && <p className="story-error" role="alert">{error}</p>}
    </main>
  );
}
