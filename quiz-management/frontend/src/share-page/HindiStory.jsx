import StoryImageViewer, { getStoryImages } from './story/StoryImageViewer.jsx';

const imageModules = import.meta.glob('./hindi-story/*.{avif,gif,jpeg,jpg,png,webp}', {
  eager: true,
  import: 'default',
  query: '?url',
});

export const pageTitle = 'Hindi Story';
export const pageDescription = 'Read illustrated Hindi stories in a full-page random slideshow.';

export default function HindiStory() {
  return (
    <StoryImageViewer
      title="Hindi Story"
      subtitle="हिंदी कहानी"
      imageFolder="frontend/src/share-page/hindi-story"
      images={getStoryImages(imageModules)}
    />
  );
}
