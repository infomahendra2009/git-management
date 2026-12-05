import StoryImageViewer, { getStoryImages } from './story/StoryImageViewer.jsx';

const imageModules = import.meta.glob('./english-story/*.{avif,gif,jpeg,jpg,png,webp}', {
  eager: true,
  import: 'default',
  query: '?url',
});

export const pageTitle = 'English Story';
export const pageDescription = 'Read illustrated English stories in a full-page random slideshow.';

export default function EnglishStory() {
  return (
    <StoryImageViewer
      title="English Story"
      imageFolder="frontend/src/share-page/english-story"
      images={getStoryImages(imageModules)}
    />
  );
}
