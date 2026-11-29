"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { saveProject } from "./actions";
import { portfolioCategories } from "../data";

const slugify = (value) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const toProject = (form) => ({
  title: form.get("title"), slug: form.get("slug"), client: form.get("client"),
  categories: form.getAll("categories"), cover_path: form.get("cover_path"),
  gallery_paths: String(form.get("gallery_paths") || "").split("\n").filter(Boolean),
  video_paths: String(form.get("video_paths") || "").split("\n").filter(Boolean),
  video_urls: String(form.get("video_urls") || "").split("\n").map((url) => url.trim()).filter(Boolean),
  video_orientation: form.get("video_orientation"), media_ratio: form.get("media_ratio"),
  view_count: form.get("view_count"),
  description: form.get("description"), role: form.get("role"), result: form.get("result"),
  tools: String(form.get("tools") || "").split(",").map((x) => x.trim()).filter(Boolean),
  project_date: form.get("project_date"), published: form.get("published") === "on",
});

export default function ProjectForm({ initial = null }) {
  const [title, setTitle] = useState(initial?.title || "");
  const [slug, setSlug] = useState(initial?.slug || "");
  const [slugEdited, setSlugEdited] = useState(Boolean(initial?.slug));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [paths, setPaths] = useState({
    cover: initial?.cover_path || "",
    gallery: initial?.gallery_paths || [],
    videos: initial?.video_paths?.length ? initial.video_paths : initial?.video_path ? [initial.video_path] : [],
  });

  async function uploadFiles(files, kind) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) { setMessage("Connect Supabase before uploading files."); return; }
    setBusy(true); setMessage("Uploading securely to your private portfolio storage…");
    try {
      const client = createBrowserClient(url, key);
      const uploaded = [];
      for (const file of Array.from(files || [])) {
        const max = kind === "video" ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
        if (file.size > max) throw new Error(`${file.name} is too large. Limit: ${kind === "video" ? "50 MB" : "15 MB"}.`);
        const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
        const base = slug || slugify(title) || "untitled-project";
        const path = `${base}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
        const { error } = await client.storage.from("portfolio-media").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
        if (error) throw error;
        uploaded.push(path);
      }
      setPaths((current) => kind === "cover" ? { ...current, cover: uploaded.at(-1) || current.cover } : kind === "video" ? { ...current, videos: [...current.videos, ...uploaded] } : { ...current, gallery: [...current.gallery, ...uploaded] });
      setMessage(`${uploaded.length} file${uploaded.length === 1 ? "" : "s"} uploaded.`);
    } catch (error) { setMessage(error.message || "Upload failed."); }
    finally { setBusy(false); }
  }

  async function handleSubmit(event) {
    event.preventDefault(); setBusy(true); setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set("cover_path", paths.cover); form.set("gallery_paths", paths.gallery.join("\n")); form.set("video_paths", paths.videos.join("\n"));
    try { await saveProject({ ...toProject(form), id: initial?.id || "" }); setMessage("Saved. Published projects are now visible on your portfolio."); if (!initial) { formElement.reset(); setTitle(""); setSlug(""); setSlugEdited(false); setPaths({ cover: "", gallery: [], videos: [] }); } }
    catch (error) { setMessage(error.message || "Could not save this project."); }
    finally { setBusy(false); }
  }

  const selectedCategories = initial?.categories?.length ? initial.categories : initial?.category ? [initial.category] : [portfolioCategories[0].slug];
  const existingVideoUrls = initial?.video_urls?.length ? initial.video_urls : initial?.video_url ? [initial.video_url] : [];

  return <form className="cms-form cms-project-form" onSubmit={handleSubmit}>
    <div className="cms-form-heading"><div><p className="cms-kicker">{initial ? "EDIT PROJECT" : "NEW PROJECT"}</p><h2>{initial ? "Update project" : "Add a project"}</h2></div>{initial && <span className="cms-kicker">/{initial.slug}</span>}</div>
    <div className="cms-fields">
      <label>Project title<input name="title" required value={title} onChange={(e) => { setTitle(e.target.value); if (!slugEdited) setSlug(slugify(e.target.value)); }} placeholder="Project title" /></label>
      <label>URL slug<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={slug} onChange={(e) => { setSlug(e.target.value); setSlugEdited(true); }} placeholder="project-title" /></label>
      <label>Brand / client (optional)<input name="client" defaultValue={initial?.client || ""} placeholder="Leave blank if not applicable" /></label>
      <label>Project date (optional)<input name="project_date" defaultValue={initial?.project_date || ""} placeholder="e.g. 2025" /></label>
      <label>Views (optional)<input name="view_count" type="number" min="0" step="1" defaultValue={initial?.view_count ?? ""} placeholder="Enter a verified view count" /><small>Shown on the Brand Collaborations page. Add only a number you can verify.</small></label>
      <label className="cms-span">Categories <small>Choose every discipline represented in this project. Use ⌘ / Ctrl to select more than one.</small><select name="categories" multiple required size="6" defaultValue={selectedCategories}>{portfolioCategories.map((item) => <option value={item.slug} key={item.slug}>{item.label}</option>)}</select></label>
      <label>My role<input name="role" defaultValue={initial?.role || ""} placeholder="e.g. Designer, editor" /></label>
      <label>Thumbnail ratio<select name="media_ratio" defaultValue={initial?.media_ratio || "landscape"}><option value="landscape">Landscape</option><option value="portrait">Portrait / 9:16</option><option value="square">Square</option></select></label>
      <label className="cms-span">Description<textarea name="description" defaultValue={initial?.description || ""} rows="4" required placeholder="Describe the project and your contribution." /></label>
      <label className="cms-span">Outcome or result (optional)<input name="result" defaultValue={initial?.result || ""} placeholder="Add only if you can verify it" /></label>
      <label className="cms-span">Tools used<input name="tools" defaultValue={initial?.tools?.join(", ") || ""} placeholder="Photoshop, Illustrator, Premiere Pro" /></label>
      <label>Cover image<input type="file" accept="image/*" onChange={(e) => uploadFiles(e.target.files, "cover")} /><small>{paths.cover || "Choose a thumbnail; stored in private Supabase media."}</small></label>
      <label>Gallery images<input type="file" accept="image/*" multiple onChange={(e) => uploadFiles(e.target.files, "gallery")} /><small>{paths.gallery.length} image(s) added.</small></label>
      <label className="cms-span">Video files<input type="file" accept="video/*" multiple onChange={(e) => uploadFiles(e.target.files, "video")} /><small>{paths.videos.length} video(s) added. Up to 50 MB each; vertical and horizontal formats supported.</small></label>
      <label>Video orientation<select name="video_orientation" defaultValue={initial?.video_orientation || "horizontal"}><option value="horizontal">Horizontal</option><option value="vertical">Vertical (9:16 / Reels / TikTok)</option></select></label>
      <label className="cms-span">Video and platform links<textarea name="video_urls" defaultValue={existingVideoUrls.join("\n")} rows="3" placeholder="Paste one https:// link per line (YouTube, Vimeo, Instagram, TikTok, etc.)" /><small>YouTube and Vimeo links are embedded. Other platform links are shown as outbound links.</small></label>
    </div>
    <label className="cms-publish"><input name="published" type="checkbox" defaultChecked={Boolean(initial?.published)} /> Publish this project on my portfolio</label><div className="cms-submit-row"><button className="cms-primary" type="submit" disabled={busy}>{busy ? "Please wait…" : initial ? "Save changes ↗" : "Save project ↗"}</button>{message && <p aria-live="polite">{message}</p>}</div>
  </form>;
}
