// Local YouTube thumbnails (src/assets/youtube/<id>.jpg), so built pages load nothing
// from img.youtube.com. Call thumbFor() from .astro files only: islands get the URLs as
// a plain { [id]: url } prop and never call import.meta.glob themselves.
const files = import.meta.glob('../assets/youtube/*.jpg', { eager: true, import: 'default' });

const thumbs = new Map(
  Object.entries(files).map(([path, image]) => [path.slice(path.lastIndexOf('/') + 1, -'.jpg'.length), image.src])
);

// Returns the built URL of the thumbnail for a YouTube video id. Throws for an id with no
// file, so a missing thumbnail fails the build instead of shipping a broken image.
export function thumbFor(id) {
  const url = thumbs.get(id);
  if (!url) {
    throw new Error(`youtube-thumbs: no thumbnail for video id "${id}"; add src/assets/youtube/${id}.jpg`);
  }
  return url;
}

// Builds the { [id]: url } object an island takes as a prop.
export function thumbsFor(ids) {
  return Object.fromEntries(ids.map((id) => [id, thumbFor(id)]));
}
