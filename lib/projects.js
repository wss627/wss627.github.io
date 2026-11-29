import { createClient } from "./supabase/server";

const BUCKET = "portfolio-media";
async function signedUrl(client, path) {
  if (!path) return null;
  const { data } = await client.storage.from(BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl || null;
}

async function signedUrls(client, paths = []) {
  return Promise.all(paths.filter(Boolean).map(async (path) => ({
    path,
    url: await signedUrl(client, path),
  })));
}

function mediaPaths(project) {
  return project.video_paths?.length ? project.video_paths : project.video_path ? [project.video_path] : [];
}

function projectMedia(project) {
  return project.video_urls?.length ? project.video_urls : project.video_url ? [project.video_url] : [];
}

export async function getPublishedProjects() {
  const client = await createClient();
  if (!client) return [];
  const { data, error } = await client.from("portfolio_projects").select("*").eq("published", true).order("created_at", { ascending: false });
  if (error || !data) return [];
  return Promise.all(data.map(async (item, index) => ({
    ...item,
    n: String(index + 1).padStart(2, "0"),
    cover_url: await signedUrl(client, item.cover_path),
    gallery_urls: await signedUrls(client, item.gallery_paths || []),
    video_file_urls: await signedUrls(client, mediaPaths(item)),
    video_urls: projectMedia(item),
    categories: item.categories?.length ? item.categories : [item.category],
  })));
}

export async function getPublishedProject(slug) {
  const client = await createClient();
  if (!client) return null;
  const { data, error } = await client.from("portfolio_projects").select("*").eq("slug", slug).eq("published", true).maybeSingle();
  if (error || !data) return null;
  return {
    ...data,
    cover_url: await signedUrl(client, data.cover_path),
    gallery_urls: await signedUrls(client, data.gallery_paths || []),
    video_file_urls: await signedUrls(client, mediaPaths(data)),
    video_urls: projectMedia(data),
    categories: data.categories?.length ? data.categories : [data.category],
  };
}
